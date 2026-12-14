import type { HamurEvent } from "hamur/server"
import type { HamurLocale } from "../types.ts"
import { interpretCatalog, parseCatalog } from "./interpret.ts"
import type { MessageStore } from "./messages.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5839 } from "hamur/diagnostics/i18n/HAMUR_E5839"
import { HAMUR_E5840 } from "hamur/diagnostics/i18n/HAMUR_E5840"
import { HAMUR_E5841 } from "hamur/diagnostics/i18n/HAMUR_E5841"

/** The default export of the file `i18n.catalog` names. */
export interface CatalogDefinition {
  /** The messages of `code`, source strings in the app's `syntax`; called once per code and `ttl`. */
  load(code: HamurLocale, event: HamurEvent): Promise<Record<string, string>> | Record<string, string>
  /** Seconds the parsed catalog is kept; default 300. */
  ttl?: number
}

export const DEFAULT_TTL = 300

/** The run-time catalog of `i18n.catalog`; checks `load` and `ttl` and returns the definition. */
export function defineCatalog(definition: CatalogDefinition): CatalogDefinition {
  if (typeof definition?.load !== "function") throw new DiagnosticError(HAMUR_E5839, {})
  const { ttl } = definition
  if (ttl !== undefined && (typeof ttl !== "number" || !(ttl > 0) || !Number.isFinite(ttl)))
    throw new DiagnosticError(HAMUR_E5840, { shown: String(ttl) })
  return definition
}

/** The value kept in `useStorage("cache")` under `i18n:catalog:<code>`: source strings, parsed again by each process, so no build's parse tree outlives it. */
export interface StoredCatalog {
  syntax: "mf1" | "mf2"
  /** Milliseconds since the epoch. */
  expires: number
  messages: Record<string, string>
}

export interface CatalogStorage {
  getItem(key: string): Promise<unknown>
  setItem(key: string, value: StoredCatalog, options: { ttl: number }): Promise<void>
}

export interface CatalogEntry {
  /** The messages that parsed; `{}` after a failed load. */
  messages: Record<string, string>
  expires: number
  ttl: number
  failed: boolean
  /** The `?v=` of the preload and the client's fetch: the catalog this entry holds. */
  version: string
}

/** A `load` that has not answered after this many milliseconds fails. */
export const LOAD_TIMEOUT = 10_000

export interface CatalogCacheOptions {
  definition: () => Promise<CatalogDefinition>
  syntax: "mf1" | "mf2"
  codes: readonly HamurLocale[]
  store: MessageStore
  storage?: () => CatalogStorage
  warn: (line: string) => void
  now?: () => number
  /** Milliseconds; default `LOAD_TIMEOUT`. */
  timeout?: number
}

export interface CatalogCache {
  /**
   * The entry of `code`, loaded at most once per `ttl`; concurrent calls share one load. Once `ttl` passes the stale entry
   * answers while one load refreshes it in the background. `undefined` for a code not configured.
   */
  ensure(code: string, event: HamurEvent | undefined): Promise<CatalogEntry | undefined>
}

export const catalogKey = (code: string): string => "i18n:catalog:" + code

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

function isStored(value: unknown, syntax: "mf1" | "mf2"): value is StoredCatalog {
  return isRecord(value) && value.syntax === syntax && typeof value.expires === "number" && isRecord(value.messages)
}

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const kindOf = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "an array" : typeof value)

async function withTimeout(work: unknown, ms: number): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("load did not answer within " + ms / 1000 + " s")), ms)
  })
  try {
    return await Promise.race([work, late])
  } finally {
    clearTimeout(timer)
  }
}

/** The server's run-time catalogs: parsed once per code and `ttl`, kept in storage, installed in `store`; a failure logs once per `ttl`. */
export function createCatalogCache(options: CatalogCacheOptions): CatalogCache {
  const { syntax, codes, store, warn } = options
  const now = options.now ?? Date.now
  const timeout = options.timeout ?? LOAD_TIMEOUT
  const entries = new Map<string, CatalogEntry>()
  const loading = new Map<string, Promise<CatalogEntry>>()

  const failed = (code: string, ttl: number, error: unknown): CatalogEntry => {
    warn(
      "[hamur] i18n: catalog load(" +
        JSON.stringify(code) +
        ") failed: " +
        reasonOf(error) +
        "; the file catalogs answer",
    )
    const expires = now() + ttl * 1000
    const entry: CatalogEntry = { messages: {}, expires, ttl, failed: true, version: String(expires) }
    entries.set(code, entry)
    store.setRemote(code, undefined)
    return entry
  }

  async function refresh(code: HamurLocale, event: HamurEvent | undefined): Promise<CatalogEntry> {
    let ttl = DEFAULT_TTL
    try {
      const definition = await options.definition()
      ttl = definition.ttl ?? DEFAULT_TTL
      const storage = options.storage?.()
      const found = storage ? await storage.getItem(catalogKey(code)).catch(() => undefined) : undefined
      const kept = isStored(found, syntax) && found.expires > now() ? found : undefined
      let source: unknown = kept?.messages
      const expires = kept?.expires ?? now() + ttl * 1000
      if (!kept) {
        source = await withTimeout(definition.load(code, event as HamurEvent), timeout)
        if (!isRecord(source)) throw new DiagnosticError(HAMUR_E5841, { kind: kindOf(source) })
      }
      const run = parseCatalog(source, syntax)
      for (const { key, reason } of run.skipped)
        warn("[hamur] i18n: catalog " + code + " " + JSON.stringify(key) + ": " + reason)
      const catalog = interpretCatalog(run.parsed, syntax)
      if (storage && !kept)
        await storage
          .setItem(catalogKey(code), { syntax, expires, messages: run.messages }, { ttl })
          .catch(() => undefined)
      const entry: CatalogEntry = { messages: run.messages, expires, ttl, failed: false, version: String(expires) }
      store.setRemote(code, catalog)
      entries.set(code, entry)
      return entry
    } catch (error) {
      return failed(code, ttl, error)
    }
  }

  return {
    ensure(code, event) {
      const known = codes.find((own) => own === code)
      if (known === undefined) return Promise.resolve(undefined)
      const held = entries.get(code)
      if (held && now() < held.expires) return Promise.resolve(held)
      let pending = loading.get(code)
      if (!pending) {
        pending = refresh(known, event).finally(() => loading.delete(code))
        loading.set(code, pending)
        if (held) event?.waitUntil(pending)
      }
      return held ? Promise.resolve(held) : pending
    },
  }
}

/** `GET <baseURL>_hamur/i18n/<code>`: the run-time messages as JSON, 404 for a code not configured, 405 for another method. */
export async function answerCatalog(
  request: Request,
  cache: CatalogCache,
  event: HamurEvent | undefined,
): Promise<Response> {
  const { method } = request
  if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } })
  const segment = /\/_hamur\/i18n\/([^/]+)$/.exec(new URL(request.url).pathname)?.[1]
  let code: string | undefined
  try {
    code = segment === undefined ? undefined : decodeURIComponent(segment)
  } catch {
    code = undefined
  }
  const entry = code === undefined ? undefined : await cache.ensure(code, event)
  if (!entry) return new Response(null, { status: 404 })
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": entry.failed ? "no-store" : "public, max-age=" + entry.ttl,
  }
  return new Response(method === "HEAD" ? null : JSON.stringify(entry.messages), { status: 200, headers })
}
