import type { MdRoot } from "hamur/markdown"
import type { StandardSchemaV1 } from "hamur/server"
import type { CacheHint, LiveCollectionDefinition, LiveCollectionResult, LiveEntry, LiveEntryResult } from "../types.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5378 } from "../diagnostics/HAMUR_E5378.ts"
import { HAMUR_E5379 } from "../diagnostics/HAMUR_E5379.ts"
import { HAMUR_E5380 } from "../diagnostics/HAMUR_E5380.ts"
import { HAMUR_E5381 } from "../diagnostics/HAMUR_E5381.ts"

/** The part of a `useStorage` mount live results are kept in. */
export interface LiveStorage {
  getItem(key: string): Promise<unknown>
  setItem(key: string, value: unknown, options?: { ttl?: number }): Promise<void>
  removeItem(key: string): Promise<void>
  clear(prefix: string): Promise<void>
}

export interface LiveContentOptions {
  /** The live collections of `content.config.ts`. */
  collections: Record<string, LiveCollectionDefinition>
  /** Every collection name of `content.config.ts`, live or not. */
  names: readonly string[]
  storage(): LiveStorage
  /** Parses a Markdown body; absent where `Bun.markdown` is not. */
  parseMarkdown?: (source: string) => Promise<MdRoot>
  /** Told once per process when the cache cannot be read or written; the result is then loaded, or not kept. */
  warn?: (message: string) => void
}

export interface LiveContent {
  getLiveCollection(name: string, filter?: unknown): Promise<LiveCollectionResult>
  getLiveEntry(name: string, filter: unknown): Promise<LiveEntryResult>
  refreshContent(options?: { collections?: string[] }): Promise<void>
}

/** An error whose message is already the one the caller gets. */
class LiveError extends Error {}

type Fields = Record<string, unknown>

const isObject = (value: unknown): value is Fields =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const isPlain = (value: unknown): value is Fields =>
  isObject(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)

const pathOf = (path: StandardSchemaV1.Issue["path"]): string =>
  (path ?? []).map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".")

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const kindOf = (value: unknown): string => {
  if (typeof value === "number") return String(value)
  if (typeof value !== "object" || value === null) return typeof value
  return (value as object).constructor?.name ?? "object"
}

/**
 * The filter as JSON with sorted object keys, so `{ a, b }` and `{ b, a }` share a cache key; an object key whose value is
 * `undefined` is left out, as JSON does, so it equals an absent key. Anything JSON would change or drop is refused.
 */
function stable(value: unknown, path: string, seen: Set<object>): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value)
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value)
  if (typeof value === "object" && (Array.isArray(value) || isPlain(value))) {
    if (seen.has(value)) throw new DiagnosticError(HAMUR_E5378, { problem: `${path} refers to itself` })
    seen.add(value)
    let text: string
    if (Array.isArray(value)) {
      const items: string[] = []
      for (let index = 0; index < value.length; index++) {
        const item = Object.hasOwn(value, index) ? value[index] : undefined
        items.push(stable(item, `${path}[${index}]`, seen))
      }
      text = `[${items.join(",")}]`
    } else {
      const fields: string[] = []
      for (const key of Object.keys(value).sort()) {
        const item = value[key]
        if (item !== undefined) fields.push(`${JSON.stringify(key)}:${stable(item, `${path}.${key}`, seen)}`)
      }
      text = `{${fields.join(",")}}`
    }
    seen.delete(value)
    return text
  }
  return refuse(value, path)
}

function refuse(value: unknown, path: string): never {
  throw new DiagnosticError(HAMUR_E5378, { problem: `got ${kindOf(value)} at ${path}` })
}

async function hashOf(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return Array.from(digest.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export const liveKeyPrefix = (collection: string): string => `content:live:${collection}`

async function snapshot(collection: string, kind: "collection" | "entry", filter: unknown) {
  const text = filter === undefined ? "" : stable(filter, "filter", new Set())
  const key = `${liveKeyPrefix(collection)}:${await hashOf(`${kind}\0${text}`)}`
  return { key, text }
}

/** `content:live:<collection>:<hash of the call and its filter>`; an `undefined` filter is no filter. */
export async function liveKey(collection: string, kind: "collection" | "entry", filter: unknown): Promise<string> {
  return (await snapshot(collection, kind, filter)).key
}

function hintOf(value: unknown): CacheHint {
  if (!isObject(value)) return {}
  const hint: CacheHint = {}
  if (Array.isArray(value.tags)) hint.tags = value.tags.filter((tag): tag is string => typeof tag === "string")
  if (typeof value.maxAge === "number" && Number.isFinite(value.maxAge) && value.maxAge >= 0) hint.maxAge = value.maxAge
  const modified =
    value.lastModified instanceof Date
      ? value.lastModified
      : typeof value.lastModified === "string" || typeof value.lastModified === "number"
        ? new Date(value.lastModified)
        : undefined
  if (modified && !Number.isNaN(modified.getTime())) hint.lastModified = modified
  return hint
}

/** The tags of every hint, the shortest `maxAge` and the latest `lastModified`. */
export function mergeHints(hints: readonly (CacheHint | undefined)[]): CacheHint {
  const merged: CacheHint = {}
  const tags = new Set<string>()
  for (const hint of hints) {
    if (!hint) continue
    for (const tag of hint.tags ?? []) tags.add(tag)
    if (hint.maxAge !== undefined) merged.maxAge = Math.min(merged.maxAge ?? Infinity, hint.maxAge)
    if (hint.lastModified && (!merged.lastModified || hint.lastModified > merged.lastModified))
      merged.lastModified = hint.lastModified
  }
  if (tags.size) merged.tags = [...tags]
  return merged
}

/** The live collections' request-time reads and their cache. */
export function createLiveContent({
  collections,
  names,
  storage,
  parseMarkdown,
  warn = () => {},
}: LiveContentOptions): LiveContent {
  /** Bumped by each refresh of a collection: a load that started before it never stores its result. */
  const generations = new Map<string, number>()
  const refreshing = new Map<string, Promise<void>>()
  const generationOf = (name: string): number => generations.get(name) ?? 0
  let warned = false
  const cacheFailed = (doing: string, error: unknown): void => {
    if (warned) return
    warned = true
    warn(`content: live results are not cached: ${doing} the cache storage failed: ${messageOf(error)}`)
  }

  function definitionOf(call: string, name: string): LiveCollectionDefinition {
    if (typeof name !== "string" || !Object.hasOwn(collections, name))
      throw new DiagnosticError(HAMUR_E5379, { call, name: JSON.stringify(name) })
    return collections[name]!
  }

  async function entryOf(call: string, definition: LiveCollectionDefinition, raw: unknown): Promise<LiveEntry> {
    if (!isObject(raw) || typeof raw.id !== "string" || !isObject(raw.data))
      throw new LiveError(`${call}: an entry must be { id: string, data: object }`)
    const where = `${call}: entry ${JSON.stringify(raw.id)}`
    let data: unknown = raw.data
    if (definition.schema) {
      let result: StandardSchemaV1.Result<unknown>
      try {
        result = await definition.schema["~standard"].validate(data)
      } catch (error) {
        throw new LiveError(`${where}: ${messageOf(error)}`, { cause: error })
      }
      if (result.issues)
        throw new LiveError(
          result.issues
            .map((issue) => `${where}: ${pathOf(issue.path) ? `${pathOf(issue.path)}: ` : ""}${issue.message}`)
            .join("\n"),
          { cause: result.issues },
        )
      data = result.value
    }
    if (!isObject(data)) throw new LiveError(`${where}: a schema output must be an object`)
    let json: Fields
    try {
      json = JSON.parse(JSON.stringify(data)) as Fields
    } catch (error) {
      throw new LiveError(`${where}: data must be JSON (${messageOf(error)})`, { cause: error })
    }
    const entry: LiveEntry = { id: raw.id, data: json }
    if (typeof raw.body === "string") {
      if (!parseMarkdown)
        throw new LiveError(
          `${where} has a Markdown body, which only the bun preset parses at run time; return a Markdown AST`,
        )
      try {
        entry.body = await parseMarkdown(raw.body)
      } catch (error) {
        throw new LiveError(`${where}: ${messageOf(error)}`, { cause: error })
      }
    } else if (raw.body !== undefined) entry.body = raw.body as MdRoot
    if (raw.cacheHint !== undefined) entry.cacheHint = hintOf(raw.cacheHint)
    return entry
  }

  const failed = (call: string, definition: LiveCollectionDefinition, error: unknown): Error =>
    error instanceof LiveError
      ? error
      : new Error(
          `${call}: ${definition.loader.name ? `loader ${JSON.stringify(definition.loader.name)}` : "loader"} failed: ${messageOf(error)}`,
          { cause: error },
        )

  function revive<T extends { cacheHint: CacheHint }>(value: T, entries: (value: T) => LiveEntry[]): T {
    value.cacheHint = hintOf(value.cacheHint)
    for (const entry of entries(value)) if (entry.cacheHint !== undefined) entry.cacheHint = hintOf(entry.cacheHint)
    return value
  }

  interface Read<T> {
    call: string
    name: string
    kind: "collection" | "entry"
    filter: unknown
    load(filter: unknown): Promise<T>
    entries(value: T): LiveEntry[]
    fail(error: Error): T
  }

  /** A failing cache read or write is a miss, never the caller's error; only the filter and the loader give `error`. */
  async function cached<T extends { error: Error | undefined; cacheHint: CacheHint }>({
    call,
    name,
    kind,
    filter,
    load,
    entries,
    fail,
  }: Read<T>): Promise<T> {
    let input
    try {
      input = await snapshot(name, kind, filter)
    } catch (error) {
      return fail(new Error(`${call}: ${messageOf(error)}`, { cause: error }))
    }
    const { key, text } = input
    await refreshing.get(name)?.catch(() => {})
    try {
      const hit = await storage().getItem(key)
      if (isObject(hit)) return revive({ ...hit, error: undefined } as unknown as T, entries)
    } catch (error) {
      cacheFailed("reading", error)
    }
    const generation = generationOf(name)
    const result = await load(text ? JSON.parse(text) : undefined)
    const { maxAge } = result.cacheHint
    if (result.error !== undefined || maxAge === undefined || !(maxAge > 0) || generation !== generationOf(name))
      return result
    try {
      const store = storage()
      await store.setItem(key, result, { ttl: maxAge })
      // A refresh whose clear ran while this write was on its way: the write landed after it.
      if (generation !== generationOf(name)) await store.removeItem(key)
    } catch (error) {
      cacheFailed("writing", error)
    }
    return result
  }

  return {
    async getLiveCollection(name, filter) {
      const call = `getLiveCollection(${JSON.stringify(name)})`
      const definition = definitionOf(call, name)
      return cached<LiveCollectionResult>({
        call,
        name,
        kind: "collection",
        filter,
        async load(filter) {
          try {
            const loaded: unknown = await definition.loader.loadCollection(filter)
            if (!isObject(loaded) || !Array.isArray(loaded.entries))
              throw new LiveError(`${call}: loadCollection must return { entries: [...] }`)
            const entries: LiveEntry[] = []
            for (const raw of loaded.entries) entries.push(await entryOf(call, definition, raw))
            return {
              entries,
              error: undefined,
              cacheHint: mergeHints([hintOf(loaded.cacheHint), ...entries.map((entry) => entry.cacheHint)]),
            }
          } catch (error) {
            return { entries: undefined, error: failed(call, definition, error), cacheHint: {} }
          }
        },
        entries: (value) => value.entries ?? [],
        fail: (error) => ({ entries: undefined, error, cacheHint: {} }),
      })
    },

    async getLiveEntry(name, filter) {
      const call = `getLiveEntry(${JSON.stringify(name)})`
      const definition = definitionOf(call, name)
      return cached<LiveEntryResult>({
        call,
        name,
        kind: "entry",
        filter,
        async load(filter) {
          try {
            const loaded: unknown = await definition.loader.loadEntry(filter)
            if (loaded === undefined || loaded === null) return { entry: undefined, error: undefined, cacheHint: {} }
            const entry = await entryOf(call, definition, loaded)
            return { entry, error: undefined, cacheHint: mergeHints([entry.cacheHint]) }
          } catch (error) {
            return { entry: undefined, error: failed(call, definition, error), cacheHint: {} }
          }
        },
        entries: (value) => (value.entry ? [value.entry] : []),
        fail: (error) => ({ entry: undefined, error, cacheHint: {} }),
      })
    },

    async refreshContent(options = {}) {
      const requested = options.collections
      if (requested !== undefined && !(Array.isArray(requested) && requested.every((name) => typeof name === "string")))
        throw new DiagnosticError(HAMUR_E5380, {})
      for (const name of requested ?? [])
        if (!names.includes(name)) throw new DiagnosticError(HAMUR_E5381, { name: JSON.stringify(name) })
      const live = (requested ?? Object.keys(collections)).filter((name) => Object.hasOwn(collections, name))
      await Promise.all(
        live.map((name) => {
          generations.set(name, generationOf(name) + 1)
          const done: Promise<void> = Promise.resolve()
            .then(() => storage().clear(liveKeyPrefix(name)))
            .finally(() => {
              if (refreshing.get(name) === done) refreshing.delete(name)
            })
          refreshing.set(name, done)
          return done
        }),
      )
    },
  }
}
