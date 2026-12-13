import { queryFolder } from "../shared/payload-key.ts"
import { parse } from "../shared/serialize.ts"
import { noteBuild } from "./app-update.ts"
import type { RedirectFlags } from "./redirect.ts"
import type { LazyRoute } from "./routes.ts"
import { urlReadsOf, type UrlReads } from "./url-reads.ts"

export type AsyncEntries = Record<string, { data?: unknown; error?: unknown }>

export type DataResult =
  | {
      type: "data"
      data: Record<string, unknown>
      deps?: Record<string, string[]>
      /** What each route's `load` run read from the URL. */
      urlReads?: Record<string, UrlReads>
      async?: AsyncEntries
      state?: Record<string, unknown>
      status?: number
      /** The chunk keys of the islands a prerendered page's render used, from its payload file. */
      islandKeys?: string[]
    }
  | ({ type: "redirect"; to: string } & RedirectFlags)
  /** A `load` returned `rewrite()`; `to` is the app path with its query. */
  | { type: "rewrite"; to: string }
  | { type: "reload" }
  /** `route`: the route whose load failed, with `data`, what the routes before it in the chain loaded. */
  | { type: "error"; error: unknown; route?: string; data?: Record<string, unknown> }

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>

export function hasLoaders(chain: Pick<LazyRoute, "hasLoader">[]): boolean {
  return chain.some((route) => route.hasLoader)
}

let prerenderedData = false
let cacheDropper: (() => void) | undefined

/** Set by the navigator while it runs: drops its client loader-data cache. */
export function setCacheDropper(next: (() => void) | undefined): void {
  cacheDropper = next
}

export function getCacheDropper(): (() => void) | undefined {
  return cacheDropper
}

/** A non-GET `$fetch` in the browser drops every client loader-data cache entry, when it is sent and when it ends. */
export function dropCachedData(): void {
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

/** What `_payloads.json` names: the keys a navigation reads from their file, and the keys whose file holds nothing. */
export interface PayloadList {
  paths: Set<string>
  empty: Set<string>
}

/** The answer of a payload key the list names empty, which a navigation takes without reading its file. */
export const EMPTY_PAYLOAD: Extract<DataResult, { type: "data" }> = Object.freeze({
  type: "data" as const,
  data: Object.freeze({}),
  state: Object.freeze({}),
  async: Object.freeze({}),
})

const strings = (value: unknown): Set<string> =>
  new Set(Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])

/**
 * The paths and empty keys of `_payloads.json`; both empty for a failed answer, one that is not JSON, or one of another
 * build, whose build id starts a version check. Never rejects.
 */
export async function fetchPayloadList(
  url: string,
  fetcher: Fetcher = (input, init) => globalThis.fetch(input, init),
): Promise<PayloadList> {
  const none = (): PayloadList => ({ paths: new Set(), empty: new Set() })
  try {
    const response = await fetcher(url, { headers: { accept: "application/json", ...deploymentHeaders() } })
    if (!response.ok) return none()
    const body = (await response.json()) as { buildId?: unknown; paths?: unknown; empty?: unknown }
    if (body?.buildId !== buildId) {
      if (typeof body?.buildId === "string") noteBuild(body.buildId)
      return none()
    }
    if (!Array.isArray(body.paths)) return none()
    return { paths: strings(body.paths), empty: strings(body.empty) }
  } catch {
    return none()
  }
}

/** The parsed payload part `hash`, one shared object per hash; rejects when it cannot be read or parsed. */
export type PartReader = (hash: string, priority?: RequestPriority) => Promise<unknown>

/** How many payload parts a part reader holds. */
export const HELD_PARTS = 32

/** Reads and parses `<publicPath>payload/<hash>.json`, holding the last `HELD_PARTS` parsed parts by hash. */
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
    const value = fetcher(url, {
      ...(credentials ? { credentials } : {}),
      ...(priority ? { priority } : {}),
    }).then(async (response) => {
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return parse(await response.text())
    })
    held.set(hash, value)
    value.catch(() => held.get(hash) === value && held.delete(hash))
    while (held.size > HELD_PARTS) held.delete(held.keys().next().value!)
    return value
  }
}

/** Fills each route of `parts` into `data` from its payload part; false when one cannot be read or parsed. */
async function fillParts(
  data: Record<string, unknown>,
  parts: Record<string, unknown>,
  read: PartReader | undefined,
  priority?: RequestPriority,
): Promise<boolean> {
  const entries = Object.entries(parts)
  if (!entries.length) return true
  if (!read || entries.some(([, hash]) => typeof hash !== "string")) return false
  try {
    const values = await Promise.all(entries.map(([, hash]) => read(hash as string, priority)))
    entries.forEach(([route], at) => (data[route] = values[at]))
    return true
  } catch {
    return false
  }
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

function urlReadsField(value: unknown): { urlReads?: Record<string, UrlReads> } {
  const urlReads = urlReadsOf(value)
  return Object.keys(urlReads).length ? { urlReads } : {}
}

function islandKeysField(value: unknown): { islandKeys?: string[] } {
  if (!Array.isArray(value)) return {}
  const islandKeys = value.filter((key): key is string => typeof key === "string")
  return islandKeys.length ? { islandKeys } : {}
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

/** Fetches a payload file. A 401 with a challenge the browser answers with a login dialog is a `reload`: the document load shows it. Rejects only on a network failure or an abort. */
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
    status?: unknown
    data?: Record<string, unknown>
    state?: Record<string, unknown>
    buildId?: unknown
    error?: unknown
    parts?: unknown
    islandKeys?: unknown
  }
  try {
    body = parse(text) as typeof body
  } catch (error) {
    return { type: "error", error }
  }
  if (!response.ok || !isRecord(body?.data))
    return { type: "error", error: body?.error ?? new Error(`${response.status} ${url}`) }
  if (buildId && body.buildId !== buildId) return { type: "reload" }
  if (body.parts !== undefined && !(isRecord(body.parts) && (await fillParts(body.data, body.parts, parts, priority))))
    return { type: "reload" }
  const { $async, $deferred, ...routes } = body.data
  return (
    routesError(routes) ?? {
      type: "data",
      data: routes,
      ...depsOf(body.deps),
      ...urlReadsField(body.urlReads),
      async: isRecord($async) ? ($async as AsyncEntries) : {},
      state: isRecord(body.state) ? body.state : {},
      ...(typeof body.status === "number" ? { status: body.status } : {}),
      ...islandKeysField(body.islandKeys),
    }
  )
}

/** The payload file of a prerendered page where a server can answer instead: `reload` for a missing, old or unreadable one, so `load` runs. Never rejects. */
export async function fetchPayload(
  url: string,
  signal?: AbortSignal,
  fetcher?: Fetcher,
  parts?: PartReader,
  priority?: RequestPriority,
): Promise<DataResult> {
  try {
    const result = await fetchData(url, signal, fetcher, undefined, parts, priority)
    return result.type === "data" ? result : { type: "reload" }
  } catch {
    return { type: "reload" }
  }
}
