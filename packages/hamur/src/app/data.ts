import { queryFolder } from "../shared/payload-key.ts"
import { parse } from "../shared/serialize.ts"
import { CHUNK_RETRY_DELAY } from "./chunk.ts"
import type { RedirectFlags } from "./redirect.ts"
import type { LazyRoute } from "./routes.ts"
import type { UrlReads } from "./url-reads.ts"

/** The values of reads, by level and name. */
export type ReadValues = Record<string, Record<string, unknown>>

export type AsyncEntries = Record<string, { data?: unknown; error?: unknown }>

/** The route whose `load` here ended the page, unset when it is not known, with what the routes before it in the chain loaded. */
interface EndedBy {
  route?: string
  data?: Record<string, unknown>
}

export type DataResult =
  | {
      type: "data"
      data: Record<string, unknown>
      /** The values of the `reads` of the page, its layout and its slots. */
      reads?: ReadValues
      /** A payload part of the file could not be read, so `reads` lacks its reads. */
      unread?: true
      deps?: Record<string, string[]>
      /** What each route's `load` run read from the URL. */
      urlReads?: Record<string, UrlReads>
      async?: AsyncEntries
      state?: Record<string, unknown>
      status?: number
      /** The chunk keys of the islands a prerendered page's render used, from its payload file. */
      islandKeys?: string[]
      /** The components its documents took from files. */
      documentComponents?: string[]
    }
  | ({ type: "redirect"; to: string } & RedirectFlags & EndedBy)
  /** A `load` returned `rewrite()`; `to` is the app path with its query. */
  | ({ type: "rewrite"; to: string } & EndedBy)
  /** `unread`: the payload parts that could not be read, on a static build. */
  | { type: "reload"; unread?: UnreadPart[] }
  /** `route`: the route whose load or read failed, with `data` and `reads`, what the routes before it in the chain loaded. */
  | {
      type: "error"
      error: unknown
      route?: string
      data?: Record<string, unknown>
      reads?: ReadValues
    }

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

export function hasLoaders(chain: Pick<LazyRoute, "hasLoader">[]): boolean {
  return chain.some((route) => route.hasLoader)
}

let prerenderedData = false
let cacheDropper: (() => void) | undefined
let drops = 0

/** How many times the client data was dropped since the page loaded, also before a navigator was there to drop it. */
export function cacheDrops(): number {
  return drops
}

/** Set by the navigator while it runs: drops its client loader-data cache. */
export function setCacheDropper(next: (() => void) | undefined): void {
  cacheDropper = next
}

export function getCacheDropper(): (() => void) | undefined {
  return cacheDropper
}

/** A non-GET `$fetch` in the browser drops every client loader-data cache entry, when it is sent and when it ends. */
export function dropCachedData(): void {
  drops++
  cacheDropper?.()
}

const cookieListeners = new Set<() => void>()

/** A cookie changed in the browser: drops the loader-data cache and every `useSnapshot` value. */
export function cookiesChanged(): void {
  dropCachedData()
  for (const listener of [...cookieListeners]) listener()
}

export function onCookieChange(listener: () => void): () => void {
  cookieListeners.add(listener)
  return () => void cookieListeners.delete(listener)
}
let buildId: string | undefined

/** Set by the client entry of a static build: navigations read the prerendered payload files. */
export function setPrerenderedData(on: boolean): void {
  prerenderedData = on
}

export function isPrerenderedData(): boolean {
  return prerenderedData
}

/** Set by `start` from `payload.buildId`; the `_b` query of payload file requests. */
export function setBuildId(id?: string): void {
  buildId = id
}

export function getBuildId(): string | undefined {
  return buildId
}

export const DEPLOYMENT_HEADER = "x-deployment-id"
let deploymentId: string | undefined

/** Set by `start` from `payload.deploymentId`, which only a Vercel build with skew protection writes. */
export function setDeploymentId(id?: string): void {
  deploymentId = id
}

/** The `x-deployment-id` header of one of Hamur's own fetches; none without a deployment id. */
export function deploymentHeaders(): Record<string, string> {
  return deploymentId === undefined ? {} : { [DEPLOYMENT_HEADER]: deploymentId }
}

/** The second argument of a `fetch` that carries `deploymentHeaders()`; none without a deployment id. */
export function deploymentInit(): [RequestInit] | [] {
  return deploymentId === undefined ? [] : [{ headers: deploymentHeaders() }]
}

/**
 * `/` → `_payload.json`, `/blog/a` and `/blog/a/` → `blog/a/_payload.json`; with the query of a payload key,
 * `/docs/dialog` and `framework=vue` → `docs/dialog/_search/framework~3Dvue/_payload.json`.
 */
export function payloadFile(path: string, query = ""): string {
  const trimmed = path.replace(/^\/+|\/+$/g, "")
  const dir = trimmed ? `${trimmed}/` : ""
  return query ? `${dir}_search/${queryFolder(query)}/_payload.json` : `${dir}_payload.json`
}

const buildQuery = () => (buildId ? `?_b=${encodeURIComponent(buildId)}` : "")

/** The payload file of `path`, and of `query` when the payload key has one, with the build id. */
export function payloadURL(baseURL: string, path: string, query = ""): string {
  return `${baseURL.replace(/\/*$/, "/")}${payloadFile(path, query)}${buildQuery()}`
}

/** `<baseURL>_payloads.json` with the build id. */
export function payloadListURL(baseURL: string): string {
  return `${baseURL.replace(/\/*$/, "/")}_payloads.json${buildQuery()}`
}

/** The parsed payload part `hash`, one shared object per hash; rejects when it cannot be read or parsed. */
export type PartReader = (hash: string, priority?: RequestPriority) => Promise<unknown>

/** How many payload parts a part reader holds. */
export const HELD_PARTS = 32

/** Reads and parses `<publicPath>payload/<hash>.json`, once more after `CHUNK_RETRY_DELAY` when that fails, holding the last `HELD_PARTS` parsed parts by hash. */
export function createPartReader(
  publicPath: string,
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
  credentials?: RequestCredentials,
): PartReader {
  const held = new Map<string, Promise<unknown>>()
  return (hash, priority) => {
    const found = held.get(hash)
    if (found) {
      held.delete(hash)
      held.set(hash, found)
      return found
    }
    const url = `${publicPath}payload/${encodeURIComponent(hash)}.json`
    const load = async (): Promise<unknown> => {
      const response = await fetcher(url, {
        ...(credentials ? { credentials } : {}),
        ...(priority ? { priority } : {}),
      })
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return parse(await response.text())
    }
    const value = load().catch(async () => {
      await new Promise((resolve) => setTimeout(resolve, CHUNK_RETRY_DELAY))
      return load()
    })
    held.set(hash, value)
    value.catch(() => held.get(hash) === value && held.delete(hash))
    while (held.size > HELD_PARTS) held.delete(held.keys().next().value!)
    return value
  }
}

/** A read whose payload part could not be read. */
export interface UnreadPart {
  level: string
  name: string
  hash: string
  error: unknown
}

/** Puts the value of each read `parts` names, by level and name, into `reads` from its payload part; the reads whose part could not be read. */
export async function fillParts(
  reads: ReadValues,
  parts: unknown,
  read: PartReader,
  priority?: RequestPriority,
): Promise<UnreadPart[]> {
  const named = Object.entries(isRecord(parts) ? parts : {}).flatMap(([level, hashes]) =>
    Object.entries(isRecord(hashes) ? hashes : {}).map(([name, hash]) => ({ level, name, hash: String(hash) })),
  )
  const unread: UnreadPart[] = []
  await Promise.all(
    named.map(async ({ level, name, hash }) => {
      try {
        const value = await read(hash, priority)
        if (!Object.hasOwn(reads, level)) reads[level] = {}
        reads[level]![name] = value
      } catch (error) {
        unread.push({ level, name, hash, error })
      }
    }),
  )
  return unread
}

function routeError(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return undefined
  const keys = Object.keys(value)
  const error = (value as { error?: unknown }).error
  return keys.length === 1 && error instanceof Error ? error : undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

/** The `deps` of an answer, when it has a record of string lists. */
export function depsOf(value: unknown): { deps?: Record<string, string[]> } {
  if (!isRecord(value)) return {}
  const deps: Record<string, string[]> = {}
  for (const [name, list] of Object.entries(value))
    if (Array.isArray(list)) deps[name] = list.filter((item): item is string => typeof item === "string")
  return { deps }
}

const readNames = (value: unknown): string[] | true | undefined =>
  value === true
    ? true
    : Array.isArray(value) && value.every((item) => typeof item === "string")
      ? (value as string[])
      : undefined

/** The well-formed records of a payload's `urlReads`. */
export function urlReadsOf(value: unknown): Record<string, UrlReads> {
  const reads: Record<string, UrlReads> = {}
  if (!value || typeof value !== "object" || Array.isArray(value)) return reads
  for (const [name, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== "object") continue
    const params = readNames((entry as UrlReads).params)
    const search = readNames((entry as UrlReads).search)
    if (params !== undefined && search !== undefined) reads[name] = { params, search }
  }
  return reads
}

function urlReadsField(value: unknown): { urlReads?: Record<string, UrlReads> } {
  const urlReads = urlReadsOf(value)
  return Object.keys(urlReads).length ? { urlReads } : {}
}

function namesField(field: "islandKeys" | "documentComponents", value: unknown): Record<string, string[]> {
  if (!Array.isArray(value)) return {}
  const names = value.filter((name): name is string => typeof name === "string")
  return names.length ? { [field]: names } : {}
}

/** The error result a routes body stands for when one of its entries is a route error. */
function routesError(routes: Record<string, unknown>): DataResult | undefined {
  const data: Record<string, unknown> = {}
  for (const [route, value] of Object.entries(routes)) {
    const error = routeError(value)
    if (error) return { type: "error", error, route, data }
    data[route] = value
  }
  return undefined
}

const BROWSER_CHALLENGE = /(?:^|,)\s*(?:basic|digest|negotiate|ntlm)(?=[\s,]|$)/i

/** Fetches a payload file; without `parts` one that names payload parts is a `reload`, as is one with a part that cannot be read on a static build. A 401 with a challenge the browser answers with a login dialog is a `reload`: the document load shows it. Rejects only on a network failure or an abort. */
export async function fetchData(
  url: string,
  signal?: AbortSignal,
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
  cache?: RequestCache,
  parts?: PartReader,
  priority?: RequestPriority,
): Promise<DataResult> {
  const response = await fetcher(url, {
    headers: { accept: "application/json", ...deploymentHeaders() },
    signal,
    ...(cache ? { cache } : {}),
    ...(priority ? { priority } : {}),
  })
  if (response.status === 401 && BROWSER_CHALLENGE.test(response.headers.get("www-authenticate") ?? ""))
    return { type: "reload" }
  if (!/^\s*application\/(?:[^;\s]*\+)?json\b/i.test(response.headers.get("content-type") ?? ""))
    return { type: "reload" }
  const text = await response.text()
  let body: {
    deps?: unknown
    urlReads?: unknown
    reads?: unknown
    status?: unknown
    data?: Record<string, unknown>
    state?: Record<string, unknown>
    buildId?: unknown
    error?: unknown
    parts?: unknown
    islandKeys?: unknown
    documentComponents?: unknown
  }
  try {
    body = parse(text) as typeof body
  } catch (error) {
    return { type: "error", error }
  }
  if (!response.ok || !isRecord(body?.data))
    return { type: "error", error: body?.error ?? new Error(`${response.status} ${url}`) }
  if (buildId && body.buildId !== buildId) return { type: "reload" }
  let reads = isRecord(body.reads) ? (body.reads as ReadValues) : undefined
  let unread = false
  if (body.parts !== undefined) {
    if (!parts) return { type: "reload" }
    const missing = await fillParts((reads ??= {}), body.parts, parts, priority)
    unread = missing.length > 0
    if (unread && prerenderedData) return { type: "reload", unread: missing }
  }
  const { $async, $deferred, ...routes } = body.data
  return (
    routesError(routes) ?? {
      type: "data",
      data: routes,
      ...depsOf(body.deps),
      ...urlReadsField(body.urlReads),
      ...(reads ? { reads } : {}),
      ...(unread ? { unread } : {}),
      async: isRecord($async) ? ($async as AsyncEntries) : {},
      state: isRecord(body.state) ? body.state : {},
      ...(typeof body.status === "number" ? { status: body.status } : {}),
      ...namesField("islandKeys", body.islandKeys),
      ...namesField("documentComponents", body.documentComponents),
    }
  )
}

/** The payload file of a prerendered page where a server can answer instead: `reload` for a missing, old or unreadable one, so `load` and the reads run. Never rejects. */
export async function fetchPayload(
  url: string,
  signal?: AbortSignal,
  fetcher?: Fetcher,
  parts?: PartReader,
  priority?: RequestPriority,
): Promise<DataResult> {
  try {
    const result = await fetchData(url, signal, fetcher, undefined, parts, priority)
    return result.type === "data" || result.type === "reload" ? result : { type: "reload" }
  } catch {
    return { type: "reload" }
  }
}
