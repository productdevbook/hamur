import { currentOf, type RequestInput } from "./request-input.ts"
import { parse } from "./parse.ts"
import { stringify } from "./stringify.ts"
import type { Shell } from "./shells.ts"

const KEY = Symbol.for("hamur.prerender.not-found")

type Registry = { [KEY]?: WeakSet<Request> }

/** Marks a request the built handler answers with a plain 404 error page, whatever routes match; only an in-process caller can set it. */
export function markNotFound(request: Request): Request {
  ;((globalThis as Registry)[KEY] ??= new WeakSet()).add(request)
  return request
}

export function isMarkedNotFound(request: RequestInput): boolean {
  const marks = (globalThis as Registry)[KEY]
  if (!marks) return false
  const current = currentOf(request)
  return current !== undefined && marks.has(current)
}

const ERROR_PAGE_KEY = Symbol.for("hamur.prerender.error-page")

type ErrorPageRegistry = { [ERROR_PAGE_KEY]?: WeakMap<Request, number> }

/** Marks a request the built handler answers with `createError({ status })` through the app error page, whatever routes match; only an in-process caller can set it. */
export function markErrorPage(request: Request, status: number): Request {
  ;((globalThis as ErrorPageRegistry)[ERROR_PAGE_KEY] ??= new WeakMap()).set(request, status)
  return request
}

export function markedErrorPage(request: RequestInput): number | undefined {
  const marks = (globalThis as ErrorPageRegistry)[ERROR_PAGE_KEY]
  if (!marks) return undefined
  const current = currentOf(request)
  return current && marks.get(current)
}

const REDIRECT_PAGE_KEY = Symbol.for("hamur.prerender.redirect-page")

export interface RedirectPageProps {
  from: string
  to: string
  status: 301 | 302 | 303 | 307 | 308
}

type RedirectPageRegistry = { [REDIRECT_PAGE_KEY]?: WeakMap<Request, RedirectPageProps> }

/** Marks a request the built handler answers with `app/redirect.<ext>` rendered with `props`; only an in-process caller can set it. */
export function markRedirectPage(request: Request, props: RedirectPageProps): Request {
  ;((globalThis as RedirectPageRegistry)[REDIRECT_PAGE_KEY] ??= new WeakMap()).set(request, props)
  return request
}

export function markedRedirectPage(request: Request): RedirectPageProps | undefined {
  return (globalThis as RedirectPageRegistry)[REDIRECT_PAGE_KEY]?.get(request)
}

const REDIRECT_KEY = Symbol.for("hamur.prerender.middleware-redirect")

type ResponseRegistry = { [REDIRECT_KEY]?: WeakSet<Response> }

/** Marks the answer built for a route middleware's `redirect()`, which depends on the request and so is not prerendered; only an in-process caller sees it. */
export function markMiddlewareRedirect(response: Response): Response {
  ;((globalThis as ResponseRegistry)[REDIRECT_KEY] ??= new WeakSet()).add(response)
  return response
}

export function isMiddlewareRedirect(response: Response): boolean {
  return (globalThis as ResponseRegistry)[REDIRECT_KEY]?.has(response) ?? false
}

const NONCE_KEY = Symbol.for("hamur.prerender.nonce")

type NonceRegistry = { [NONCE_KEY]?: WeakSet<Response> }

/** Marks a document written with a CSP nonce, which is per request and so is not prerendered. */
export function markNonce(response: Response): Response {
  ;((globalThis as NonceRegistry)[NONCE_KEY] ??= new WeakSet()).add(response)
  return response
}

export function hasNonce(response: Response): boolean {
  return (globalThis as NonceRegistry)[NONCE_KEY]?.has(response) ?? false
}

const PRERENDER_KEY = Symbol.for("hamur.prerender.request")

type PrerenderRegistry = { [PRERENDER_KEY]?: WeakMap<Request, { prerendered: true; paramsId?: string }> }

/** Marks a request of the prerender crawl, which the handler serves untraced, so no written document carries a trace id. */
export function markPrerender(request: Request, paramsId?: string): Request {
  ;((globalThis as PrerenderRegistry)[PRERENDER_KEY] ??= new WeakMap()).set(request, {
    prerendered: true,
    ...(paramsId ? { paramsId } : {}),
  })
  return request
}

export function prerenderFields(request: RequestInput) {
  const marks = (globalThis as PrerenderRegistry)[PRERENDER_KEY]
  if (!marks) return undefined
  const current = currentOf(request)
  return current && marks.get(current)
}

export function isPrerender(request: RequestInput): boolean {
  return prerenderFields(request) !== undefined
}

const FULL_PAYLOAD_KEY = Symbol.for("hamur.prerender.full-payload")

type FullPayloadRegistry = { [FULL_PAYLOAD_KEY]?: WeakSet<Request> }

/** The page's payload holds the values of its reads, of a page the browser renders too; the crawl writes them into `_payload.json`. */
export function markFullPayload(request: Request): Request {
  ;((globalThis as FullPayloadRegistry)[FULL_PAYLOAD_KEY] ??= new WeakSet()).add(request)
  return request
}

export function isFullPayload(request: RequestInput): boolean {
  const marks = (globalThis as FullPayloadRegistry)[FULL_PAYLOAD_KEY]
  if (!marks) return false
  const current = currentOf(request)
  return current !== undefined && marks.has(current)
}

const FULL_RENDER_KEY = Symbol.for("hamur.prerender.full-render")

type FullRenderRegistry = { [FULL_RENDER_KEY]?: WeakSet<Request> }

/** Under config `ssr: false` the handler renders this request's page in full, unless the page's meta or its rule says `ssr: false`; only an in-process caller can set it. */
export function markFullRender(request: Request): Request {
  ;((globalThis as FullRenderRegistry)[FULL_RENDER_KEY] ??= new WeakSet()).add(request)
  return request
}

export function isFullRender(request: RequestInput): boolean {
  const marks = (globalThis as FullRenderRegistry)[FULL_RENDER_KEY]
  if (!marks) return false
  const current = currentOf(request)
  return current !== undefined && marks.has(current)
}

/** Set to `inputs` on a prerender request to a `prerender` function's endpoint, which then answers the list `prerender.inputs()` returns instead of calling the function. */
export const PRERENDER_INPUTS_HEADER = "x-hamur-prerender"

const CALLS_KEY = Symbol.for("hamur.prerender.function-calls")

export interface RecordedFunctionCall {
  input: unknown
  path: string
}

type CallRegistry = { [CALLS_KEY]?: Map<string, RecordedFunctionCall[]> }

/** Notes an in-process call of a server function made while the prerender request of `path` renders; the static build reads them to write the answers. */
export function recordFunctionCall(id: string, input: unknown, path: string): void {
  const calls = ((globalThis as CallRegistry)[CALLS_KEY] ??= new Map())
  const list = calls.get(id)
  if (list) list.push({ input, path })
  else calls.set(id, [{ input, path }])
}

/** The calls noted since the last `takeFunctionCalls`, by function id. */
export function takeFunctionCalls(): Map<string, RecordedFunctionCall[]> {
  const registry = globalThis as CallRegistry
  const calls = registry[CALLS_KEY] ?? new Map()
  delete registry[CALLS_KEY]
  return calls
}

const SERVER_KEY = Symbol.for("hamur.prerender.server")

type ServerRegistry = { [SERVER_KEY]?: number }

/** Loads the build-time server: a handler created while `load` runs never traces, so the build makes no span and no `traceparent`, in-process calls included. */
export async function loadPrerenderServer<T>(load: () => Promise<T>): Promise<T> {
  const registry = globalThis as ServerRegistry
  registry[SERVER_KEY] = (registry[SERVER_KEY] ?? 0) + 1
  try {
    return await load()
  } finally {
    registry[SERVER_KEY]! -= 1
  }
}

export function isPrerenderServer(): boolean {
  return ((globalThis as ServerRegistry)[SERVER_KEY] ?? 0) > 0
}

const APP_KEY = Symbol.for("hamur.prerender.app")

/** The app handler of a built server, before a preset's entry wraps it. */
export interface PrerenderApp {
  fetch(request: Request): Promise<Response>
}

type AppRegistry = { [APP_KEY]?: PrerenderApp }

/** What the server entry exports instead of the preset's own entry while the prerender loads it: `app` is kept for `takePrerenderApp` and no platform code starts. Undefined in every other load. */
export function prerenderEntry(app: PrerenderApp): Record<string, never> | undefined {
  if (!isPrerenderServer()) return undefined
  ;(globalThis as AppRegistry)[APP_KEY] = app
  return {}
}

/** The app handler of the server entry loaded last. */
export function takePrerenderApp(): PrerenderApp | undefined {
  const registry = globalThis as AppRegistry
  const app = registry[APP_KEY]
  delete registry[APP_KEY]
  return app
}

const RUNS_KEY = Symbol.for("hamur.prerender.runs")

type RunRegistry = { [RUNS_KEY]?: Set<Promise<unknown>> }

/** An `enqueue` run of the build-time server, which the prerender awaits before it ends. */
export function trackPrerenderRun(run: Promise<unknown>): void {
  const runs = ((globalThis as RunRegistry)[RUNS_KEY] ??= new Set())
  runs.add(run)
  const remove = () => void runs.delete(run)
  run.then(remove, remove)
}

/** Resolves once every tracked run settled, those the runs started included. */
export async function settlePrerenderRuns(): Promise<void> {
  const runs = (globalThis as RunRegistry)[RUNS_KEY]
  while (runs?.size) await Promise.allSettled([...runs])
}

const ROUTES_KEY = Symbol.for("hamur.prerender.routes")

type RoutesRegistry = { [ROUTES_KEY]?: WeakMap<Request, string[]> }

/** The paths a handler hands to the prerender queue while it answers `request`; the crawl reads them once the answer is in. */
export function collectPrerenderRoutes(request: Request): string[] {
  const paths: string[] = []
  ;((globalThis as RoutesRegistry)[ROUTES_KEY] ??= new WeakMap()).set(request, paths)
  return paths
}

/** Adds `paths` to the list `collectPrerenderRoutes` made for `request`; false when the request is not one that collects. */
export function addPrerenderRoutes(request: Request, paths: readonly string[]): boolean {
  const list = (globalThis as RoutesRegistry)[ROUTES_KEY]?.get(request)
  if (!list) return false
  list.push(...paths)
  return true
}

const ISLANDS_KEY = Symbol.for("hamur.prerender.server-islands")

type IslandsRegistry = { [ISLANDS_KEY]?: WeakMap<Request, string[]> }

/** The server islands the page of `request` renders; the static preset's crawl refuses a page that has one. */
export function collectServerIslands(request: Request): string[] {
  const names: string[] = []
  ;((globalThis as IslandsRegistry)[ISLANDS_KEY] ??= new WeakMap()).set(request, names)
  return names
}

/** Adds `names` to the list `collectServerIslands` made for `request`, each once. */
export function addServerIslands(request: Request, names: readonly string[]): void {
  const list = (globalThis as IslandsRegistry)[ISLANDS_KEY]?.get(request)
  if (list) for (const name of names) if (!list.includes(name)) list.push(name)
}

const ISLAND_KEYS_KEY = Symbol.for("hamur.prerender.island-keys")

type IslandKeysRegistry = { [ISLAND_KEYS_KEY]?: WeakMap<Request, string[]> }

/** The chunk keys of the islands a fully hydrated page of `request` rendered; the crawl writes them into the page's payload file. */
export function collectIslandKeys(request: Request): string[] {
  const keys: string[] = []
  ;((globalThis as IslandKeysRegistry)[ISLAND_KEYS_KEY] ??= new WeakMap()).set(request, keys)
  return keys
}

/** Adds `keys` to the list `collectIslandKeys` made for `request`, each once. */
export function addIslandKeys(request: Request, keys: readonly string[]): void {
  const list = (globalThis as IslandKeysRegistry)[ISLAND_KEYS_KEY]?.get(request)
  if (list) for (const key of keys) if (!list.includes(key)) list.push(key)
}

const SHELL_KEY = Symbol.for("hamur.prerender.shell")

/** What the handler hands the prerender for a shell request: the shell, or why the page cannot be one. */
export interface ShellBuild {
  shell?: Shell
  refused?: string
  /** The lazy reads run and settle before the render: a static host has no request to fill their holes. */
  settlesReads?: boolean
}

type ShellRegistry = { [SHELL_KEY]?: WeakMap<Request, ShellBuild> }

/** Marks a prerender request whose page the handler renders as a shell, every hole left as its fallback, but for a lazy read under `settlesReads`; only an in-process caller can set it. */
export function collectShell(request: Request, settlesReads = false): ShellBuild {
  const build: ShellBuild = settlesReads ? { settlesReads } : {}
  ;((globalThis as ShellRegistry)[SHELL_KEY] ??= new WeakMap()).set(request, build)
  return build
}

export function shellBuildOf(request: RequestInput): ShellBuild | undefined {
  const marks = (globalThis as ShellRegistry)[SHELL_KEY]
  if (!marks) return undefined
  const current = currentOf(request)
  return current && marks.get(current)
}

const STATIC_KEY = Symbol.for("hamur.prerender.static-reads")

type StaticRegistry = { [STATIC_KEY]?: WeakMap<Request, string[]> }

/** Marks a prerender request of an `ensureStatic` page; the handler lists each part of the request its reads read. */
export function collectStaticReads(request: Request): string[] {
  const reads: string[] = []
  ;((globalThis as StaticRegistry)[STATIC_KEY] ??= new WeakMap()).set(request, reads)
  return reads
}

const CACHE_TAGS_KEY = Symbol.for("hamur.prerender.cache-tags")

type CacheTagRegistry = { [CACHE_TAGS_KEY]?: WeakMap<Request, string[]> }

/** Marks a prerender request of an `isr` seed; the handler renders it on a cache fill and lists the tags the fill gathered. */
export function collectCacheTags(request: Request): string[] {
  const tags: string[] = []
  ;((globalThis as CacheTagRegistry)[CACHE_TAGS_KEY] ??= new WeakMap()).set(request, tags)
  return tags
}

/** The list `collectCacheTags` made for `request`, `undefined` when it is not one that collects. */
export function cacheTagsOf(request: RequestInput): string[] | undefined {
  const marks = (globalThis as CacheTagRegistry)[CACHE_TAGS_KEY]
  if (!marks) return undefined
  const current = currentOf(request)
  return current && marks.get(current)
}

/** Adds `message` to the list `collectStaticReads` made for `request`; false when the request is not one that collects. */
export function addStaticRead(request: Request, message: string): boolean {
  const list = (globalThis as StaticRegistry)[STATIC_KEY]?.get(request)
  if (!list) return false
  if (!list.includes(message)) list.push(message)
  return true
}

const hasStaticReads = (request: Request) => ((globalThis as StaticRegistry)[STATIC_KEY]?.get(request)?.length ?? 0) > 0

const CHECKS_KEY = Symbol.for("hamur.prerender.checks")

interface PrerenderChecks {
  names: string[]
  readsOnly: boolean
}

type CheckRegistry = { [CHECKS_KEY]?: WeakMap<Request, PrerenderChecks> }

/**
 * The list the handlers with `authorize` that `request` calls are added to; with `readsOnly`, as for a shell, those a read of the
 * page calls and no other. Only an in-process caller gets one.
 */
export function collectChecks(request: Request, readsOnly = false): string[] {
  const names: string[] = []
  ;((globalThis as CheckRegistry)[CHECKS_KEY] ??= new WeakMap()).set(request, { names, readsOnly })
  return names
}

/** Whether this process made such a list, as only a build does. */
export const collectsChecks = (): boolean => (globalThis as CheckRegistry)[CHECKS_KEY] !== undefined

/** Adds `name` to the list `collectChecks` made for `request`, if any; `read` says that a read of the page asks. */
export function addPrerenderCheck(request: Request, name: string, read = false): void {
  const checks = (globalThis as CheckRegistry)[CHECKS_KEY]?.get(request)
  if (checks && (read || !checks.readsOnly) && !checks.names.includes(name)) checks.names.push(name)
}

const ERRORS_KEY = Symbol.for("hamur.prerender.errors")

type ErrorRegistry = { [ERRORS_KEY]?: WeakMap<Request, string[]> }

/** Marks a prerender request of `--debug-prerender`; the handler lists the stack of each error the render reports. */
export function collectErrors(request: Request): string[] {
  const errors: string[] = []
  ;((globalThis as ErrorRegistry)[ERRORS_KEY] ??= new WeakMap()).set(request, errors)
  return errors
}

/** Adds an error's stack to the list `collectErrors` made for `request`; false when the request is not one that collects. */
export function addError(request: Request, error: unknown): boolean {
  const list = (globalThis as ErrorRegistry)[ERRORS_KEY]?.get(request)
  if (!list) return false
  list.push(error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error))
  return true
}

const ENTRIES_KEY = Symbol.for("hamur.prerender.entries")

/** The route whose `entries` the build asks for, and the parent's param set when the route has a parent with entries. */
export interface EntriesAsk {
  route: string
  parent?: Record<string, string | string[] | undefined>
}

type EntriesRegistry = { [ENTRIES_KEY]?: WeakMap<Request, EntriesAsk> }

/** Marks a prerender request that the built handler answers with the `entries` of `ask.route` instead of a page; only an in-process caller can set it. */
export function markEntries(request: Request, ask: EntriesAsk): Request {
  ;((globalThis as EntriesRegistry)[ENTRIES_KEY] ??= new WeakMap()).set(request, ask)
  return request
}

export function entriesAsk(request: Request): EntriesAsk | undefined {
  return (globalThis as EntriesRegistry)[ENTRIES_KEY]?.get(request)
}

/** The request of a target pass keeps the marks an in-process caller set on the one asked for, and its prerender route list. */
export function carryMarks(from: Request, to: Request): Request {
  const fields = prerenderFields(from)
  if (fields) markPrerender(to, fields.paramsId)
  if (isFullPayload(from)) markFullPayload(to)
  if (isFullRender(from)) markFullRender(to)
  const registry = globalThis as RoutesRegistry
  const routes = registry[ROUTES_KEY]?.get(from)
  if (routes) registry[ROUTES_KEY]!.set(to, routes)
  const islands = (globalThis as IslandsRegistry)[ISLANDS_KEY]?.get(from)
  if (islands) (globalThis as IslandsRegistry)[ISLANDS_KEY]!.set(to, islands)
  const islandKeys = (globalThis as IslandKeysRegistry)[ISLAND_KEYS_KEY]?.get(from)
  if (islandKeys) (globalThis as IslandKeysRegistry)[ISLAND_KEYS_KEY]!.set(to, islandKeys)
  const reads = (globalThis as StaticRegistry)[STATIC_KEY]?.get(from)
  if (reads) (globalThis as StaticRegistry)[STATIC_KEY]!.set(to, reads)
  const tags = (globalThis as CacheTagRegistry)[CACHE_TAGS_KEY]?.get(from)
  if (tags) (globalThis as CacheTagRegistry)[CACHE_TAGS_KEY]!.set(to, tags)
  const errors = (globalThis as ErrorRegistry)[ERRORS_KEY]?.get(from)
  if (errors) (globalThis as ErrorRegistry)[ERRORS_KEY]!.set(to, errors)
  const checks = (globalThis as CheckRegistry)[CHECKS_KEY]?.get(from)
  if (checks) (globalThis as CheckRegistry)[CHECKS_KEY]!.set(to, checks)
  const shell = shellBuildOf(from)
  if (shell) (globalThis as ShellRegistry)[SHELL_KEY]!.set(to, shell)
  const shared = (globalThis as SharedRegistry)[SHARED_KEY]?.get(from)
  if (shared) markSharedData(to, shared)
  return to
}

const SHARED_KEY = Symbol.for("hamur.prerender.shared-data")

/** One prerender run's kept values: `stringify` text per key, or `undefined` once the call is known not to be kept. */
export type SharedData = Map<string, Promise<string | undefined>>

type SharedRegistry = { [SHARED_KEY]?: WeakMap<Request, SharedData> }

export function createSharedData(): SharedData {
  return new Map()
}

/** Ties a request to the map of the run that made it; only an in-process caller can set it. */
export function markSharedData(request: Request, data: SharedData): Request {
  ;((globalThis as SharedRegistry)[SHARED_KEY] ??= new WeakMap()).set(request, data)
  return request
}

const TAINT_KEY = Symbol.for("hamur.prerender.taints")

type TaintRegistry = { [TAINT_KEY]?: number }

/** `taint()` calls it, so a shared call that tainted a value can be told from one that did not. */
export function noteTaint(): void {
  const registry = globalThis as TaintRegistry
  registry[TAINT_KEY] = (registry[TAINT_KEY] ?? 0) + 1
}

export interface SharedEvent {
  request: Request
  response: { status: number; statusText?: string; headers: Headers }
}

const effectsOf = ({ response }: SharedEvent) =>
  JSON.stringify([response.status, response.statusText, [...response.headers]])

function roundTrips(value: unknown, seen = new Set<object>()): boolean {
  if (value instanceof Error) return false
  if (value === null || typeof value !== "object" || seen.has(value)) return true
  seen.add(value)
  const items =
    value instanceof Map
      ? [...value.keys(), ...value.values()]
      : value instanceof Set
        ? [...value]
        : Object.values(value)
  return items.every((item) => roundTrips(item, seen))
}

/**
 * `run` for a prerender request once per `key` within the run of that request; a caller that arrives while it runs
 * waits for it. The first caller gets its own value; the others get a parse of the kept `stringify` text. A call is not kept
 * when it throws, called `taint()`, met a check of `authorize` (`checked`), changed the response of `event`, or returned a value the
 * serializer cannot give back as it was (an `Error`, a function); every caller of such a call runs `run` itself.
 * `guard` gives the event's static guard: a guarded caller takes only a value a guarded call made, since the read of the request
 * in an unguarded one was never reported.
 */
export async function sharedPrerenderRun<T>(
  event: SharedEvent,
  key: string | undefined,
  run: () => T | Promise<T>,
  guard: () => unknown = () => undefined,
  checked: () => boolean = () => false,
): Promise<T> {
  const map =
    key === undefined || !isPrerender(event.request)
      ? undefined
      : (globalThis as SharedRegistry)[SHARED_KEY]?.get(event.request)
  if (!map || key === undefined) return run()
  const guarded = guard()
  const staticKey = `static:${key}`
  const ownKey = guarded ? staticKey : key
  const held = map.get(staticKey) ?? map.get(ownKey)
  if (held) {
    const text = await held
    return text === undefined ? run() : (parse(text) as T)
  }
  const taints = (globalThis as TaintRegistry)[TAINT_KEY] ?? 0
  const effects = effectsOf(event)
  const first = (async () => {
    const value = await run()
    if (
      checked() ||
      ((globalThis as TaintRegistry)[TAINT_KEY] ?? 0) !== taints ||
      effectsOf(event) !== effects ||
      (guarded && (guard() !== guarded || hasStaticReads(event.request))) ||
      !roundTrips(value)
    )
      return { value }
    try {
      return { value, text: stringify(value) }
    } catch {
      return { value }
    }
  })()
  const pending = first.then(
    (kept) => kept.text,
    () => undefined,
  )
  map.set(ownKey, pending)
  try {
    const { value, text } = await first
    if (text === undefined && map.get(ownKey) === pending) map.delete(ownKey)
    return value
  } catch (error) {
    if (map.get(ownKey) === pending) map.delete(ownKey)
    throw error
  }
}
