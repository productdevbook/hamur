import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2430, HAMUR_E2431 } from "../shared/diagnostics/texts/server.ts"
import { reasonPhrase } from "../app/error.ts"
import type { ForwardedCookies } from "./cookie.ts"
import {
  abortable,
  createFetchLoop,
  isJsonType,
  parsed,
  type $Fetch,
  type FetchAnswer,
  type FetchAttempt,
  type FetchCall,
  type HamurFetchRoutes,
  type ServerCacheOptions,
} from "../shared/fetch.ts"
import { stripBase } from "../shared/url.ts"
import { collectsChecks } from "../shared/prerender.ts"
import { currentRuns, requestStore } from "./context.ts"
import { eventLog, type HamurEvent } from "./event.ts"
import {
  cacheStateOf,
  fetchLogOptions,
  logCall,
  noteSentRequest,
  sentRequestOf,
  shownTarget,
  type FetchCacheState,
} from "./fetch-log.ts"
import { heldBody } from "./handler.ts"
import { identityOf } from "./identity.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import { clearMemo, memoized } from "./memo.ts"
import { runtimePreset, useRuntimeEnv } from "./runtime-env.ts"
import { hasHook, hookEach, type Hooks } from "../hooks/index.ts"
import type { ServerHooks } from "./plugin.ts"
import { linkTenant } from "./tenant-source.ts"
import { linkAsker, linkRequest, peekRequestId, requestIdHeader } from "./telemetry/request-id.ts"
import {
  callerTrace,
  linkTrace,
  outgoingHeaders,
  propagatesTo,
  startSpan,
  type RecordingSpan,
  type SpanAttributes,
  type TraceLink,
  type TraceState,
} from "./telemetry/trace.ts"

export type AppFetch = (request: Request) => Promise<Response>

export interface CreateFetchOptions {
  /** Answers URLs starting with `/` in process; without it they go to the network `fetch`. */
  local?: () => AppFetch | undefined
  /** The event whose `cookie` and `authorization` headers an in-process call forwards, and whose request abort it follows. */
  event?: HamurEvent
  /** `app.baseURL`: joined before a URL starting with `/` when the call passes no `baseURL`. A function is read on every call. */
  baseURL?: string | (() => string | undefined)
  /** An in-process call sends `header()` as its `cookie` and hands the answer's `set-cookie` lines to `forward`. */
  cookies?: ForwardedCookies
  /** The server hooks `fetch:request` and `fetch:response` run for each call; read on every call. */
  hooks?: () => Hooks<Pick<ServerHooks, "fetch:request" | "fetch:response">> | undefined
  /** The name of a service binding in the Cloudflare env; URLs starting with `/` call its `fetch` instead of `local`. Throws on another preset. */
  binding?: string
}

const FORWARDED = ["cookie", "authorization"]
const LOCAL_ORIGIN = "http://localhost"

/** The client span of a call (while sampled) and its `traceparent`: always in process, on the network when `propagate` allows; a header the caller set wins. */
function traceCall(
  trace: TraceState,
  method: string,
  target: string,
  localOrigin: string | undefined,
  headers: Headers,
): { span?: RecordingSpan; link?: TraceLink } {
  let url: URL | undefined
  try {
    url = new URL(localOrigin === undefined ? target : `${localOrigin}${target}`)
  } catch {}
  let span: RecordingSpan | undefined
  if (trace.span) {
    const attributes: SpanAttributes = { "http.request.method": method, "hamur.fetch.local": localOrigin !== undefined }
    if (url) {
      attributes["url.full"] = `${url.origin}${url.pathname}`
      attributes["server.address"] = url.hostname
      attributes["server.port"] = Number(url.port) || (url.protocol === "https:" ? 443 : 80)
    }
    span = startSpan(trace, method, "client", attributes)
  }
  if (headers.has("traceparent") || (localOrigin === undefined && !(url && propagatesTo(trace, url))))
    return span ? { span } : {}
  for (const [name, value] of outgoingHeaders(trace, span?.spanId)) headers.set(name, value)
  if (localOrigin === undefined) return span ? { span } : {}
  const link: TraceLink = {
    sampled: trace.sampled,
    traceId: trace.traceId,
    spanId: span?.spanId ?? trace.spanId,
    tracestate: trace.tracestate,
  }
  return span ? { span, link } : { link }
}

const networkAnswers = new WeakSet<Response>()

/** Marks an in-process answer whose headers came from the network (a `proxy` route rule), so its `set-cookie` is not forwarded. */
export function markNetworkAnswer(response: Response): void {
  networkAnswers.add(response)
}

const FETCH_MEMO = Symbol("fetch")

export interface BufferedAnswer {
  status: number
  statusText: string
  headers: [string, string][]
  bytes: Uint8Array<ArrayBuffer> | undefined
  /** The text the body was made from, when Hamur made it; `bytes` is unset then. */
  text?: string
}

export function fetchDestination(method: string, url: string, binding?: string): string {
  return binding === undefined ? `${method} ${url}` : `binding ${JSON.stringify(binding)}\n${method} ${url}`
}

/** Method, final URL and the headers the call sends, the forwarded ones included; `Headers` iterates its names lower-cased and sorted. */
function memoKey(method: string, target: string, headers: Headers, binding?: string): string {
  return [fetchDestination(method, target, binding), ...[...headers].map(([name, value]) => `${name}: ${value}`)].join(
    "\n",
  )
}

async function buffered(response: Response): Promise<BufferedAnswer> {
  const { status, statusText } = response
  const headers = [...response.headers] as [string, string][]
  const held = heldBody(response)
  if (typeof held === "string") return { status, statusText, headers, bytes: undefined, text: held }
  const bytes = response.body ? new Uint8Array(await response.arrayBuffer()) : undefined
  return { status, statusText, headers, bytes }
}

const utf8 = new TextEncoder()

const NULL_BODY = new Set([204, 205, 304])

/**
 * What a `serverCache` call hands the server's cache: `url` is absolute (an in-process one on the request's origin), `path`
 * is the app path of an in-process URL, and `run` sends the call; with `caller` the in-process request is linked to that event and
 * follows no abort of the visitor's, since the answer is shared.
 */
export interface FetchCacheCall {
  binding?: string
  options: ServerCacheOptions
  method: string
  url: string
  headers: Headers
  path: string | undefined
  event: HamurEvent | undefined
  run: (signal?: AbortSignal, caller?: HamurEvent) => Promise<Response>
  /** Called once with what the call's cache did. */
  state?: (state: FetchCacheState) => void
}

/** A stored answer, or a `Response` sent live: over the entry cap, or a draft call. */
export type FetchCache = (call: FetchCacheCall) => Promise<BufferedAnswer | Response>

/** The refusal of a `cookie` or `authorization` a `serverCache` call sends without `varies` naming it. */
export const sharedCredential = (name: string) =>
  new TypeError(
    `$fetch serverCache would share the answer to the "${name}" header the call sends: add "${name}" to varies, so each value has its own entry, or drop the header`,
  )

const taken = new WeakSet<Response>()

/** A live answer reaches every caller that joined its fill; the first takes it, and false tells the others to send their own call. */
export function takeLive(response: Response): boolean {
  if (taken.has(response)) return false
  taken.add(response)
  return true
}

/** What a `fetch:request` hook changed in a `serverCache` request, whose key was read before the hooks ran. */
function hookChange(before: { url: string; method: string; headers: Headers }, after: Request): TypeError | undefined {
  const refused = (what: string) =>
    new TypeError(
      `$fetch serverCache keys the call before the fetch:request hooks run, so a hook may not change it (it changed ${what})`,
    )
  if (after.url !== before.url) return refused("the URL")
  if (after.method !== before.method) return refused("the method")
  const names = new Set([...before.headers.keys(), ...after.headers.keys()])
  for (const name of names) {
    if (after.headers.get(name) === before.headers.get(name)) continue
    return name === "cookie" || name === "authorization" ? sharedCredential(name) : refused(`the "${name}" header`)
  }
  return undefined
}

let fetchCache: FetchCache | undefined

/** Called by the app handler, so the cache engine stays out of the client bundle and `serverCache` does nothing there. */
export function setFetchCache(cache: FetchCache | undefined): void {
  fetchCache = cache
}

/** Each memoized caller gets its own `Response` of the one buffered answer. */
function replayed({ status, statusText, headers, bytes, text }: BufferedAnswer): Response {
  const body = text === undefined ? bytes?.slice() : utf8.encode(text)
  return new Response(body && !NULL_BODY.has(status) ? body : null, { status, statusText, headers })
}

/** The data of a 2xx answer held as text, when nothing of the call sees its `Response`; as `Response.text()` does, lone surrogates are replaced and a byte order mark is dropped. */
function unseen<T>(call: FetchCall, { status, headers, text }: BufferedAnswer): FetchAnswer<T> | undefined {
  const { options } = call.ctx
  if (
    text === undefined ||
    status < 200 ||
    status > 299 ||
    NULL_BODY.has(status) ||
    call.method === "HEAD" ||
    call.seen ||
    options.onRequestError !== undefined ||
    options.onResponse !== undefined ||
    options.onResponseError !== undefined ||
    typeof options.retryDelay === "function" ||
    options.maxBytes !== undefined
  )
    return undefined
  const contentType = headers.find(([name]) => name === "content-type")?.[1] ?? null
  const type = options.responseType ?? (isJsonType(contentType) ? "json" : "text")
  if (type !== "json" && type !== "text") return undefined
  const read = text.toWellFormed().replace(/^\uFEFF/, "")
  return { data: (type === "json" ? parsed(read, options.parseResponse) : read) as T }
}

/** What the log line of a call needs besides its answer; `status` is set when the answer has no `Response`. */
interface CallState {
  cache?: FetchCacheState
  status?: number
}

interface ServiceBinding {
  fetch(request: Request): Promise<Response>
}

const serviceFetch =
  (service: ServiceBinding): AppFetch =>
  (request) =>
    service.fetch(request)

function needCloudflare(event: HamurEvent | undefined): void {
  const preset = event?.runtime.name ?? runtimePreset()
  if (preset !== undefined && preset !== "cloudflare") throw new DiagnosticError(HAMUR_E2430, {})
}

/** The Cloudflare service binding `name`, read from the env on each call, since a module-scope client may be made before the env exists. */
function bindingService(name: string, event: HamurEvent | undefined): ServiceBinding {
  needCloudflare(event)
  const env = (event?.runtime.env ?? useRuntimeEnv()) as unknown as Record<string, unknown> | undefined
  const service = env?.[name] as ServiceBinding | undefined
  if (typeof service?.fetch !== "function") throw new DiagnosticError(HAMUR_E2431, { name })
  return service
}

/** An ofetch-like client; with `local`, URLs starting with `/` call the app handler without a socket. */
export function createFetch<R = HamurFetchRoutes>({
  local,
  event,
  baseURL,
  cookies,
  hooks,
  binding,
}: CreateFetchOptions = {}): $Fetch<R> {
  if (binding !== undefined) needCloudflare(event)
  /** A call that runs as an access token's user shares no cookie with the requests it makes. */
  const cookieless = () => event !== undefined && identityOf(event) !== undefined

  function forwardedOf(headers: Headers, anonymous: boolean): Headers {
    const forwarded = new Headers(headers)
    for (const name of anonymous || binding !== undefined ? [] : FORWARDED) {
      if (name === "cookie" && cookieless()) continue
      if (forwarded.has(name)) continue
      const value =
        name === "cookie" && cookies ? cookies.header() : event ? requestHeaders(event.request).get(name) : null
      if (value === null) continue
      if (event) assertStaticRead(event, `the header ${JSON.stringify(name)}`)
      forwarded.set(name, value)
    }
    const id = event ? peekRequestId(event) : undefined
    if (id !== undefined && !forwarded.has(requestIdHeader(event!))) forwarded.set(requestIdHeader(event!), id)
    return forwarded
  }

  async function run<T>(call: FetchCall): Promise<FetchAnswer<T>> {
    const logOptions = fetchLogOptions()
    const logged = logOptions ? (event ?? requestStore()?.event) : undefined
    if (!logOptions || !logged) return runCall<T>(call)
    logCall(call)
    const start = performance.now()
    const state: CallState = {}
    let status = 0
    try {
      const result = await runCall<T>(call, state)
      status = result.response?.status ?? state.status ?? 0
      return result
    } catch (error) {
      const thrown = (error as { status?: unknown } | null)?.status
      if (typeof thrown === "number") status = thrown
      throw error
    } finally {
      const inProcess =
        call.target.startsWith("/") &&
        !call.target.startsWith("//") &&
        (binding !== undefined || local?.() !== undefined)
      const request = sentRequestOf(call)
      const cache = state.cache ?? (request && cacheStateOf(request))
      const duration = Math.round((performance.now() - start) * 10) / 10
      const url = shownTarget(call.target, inProcess ? logged.url.origin : undefined, logOptions.fullUrl)
      eventLog(logged)
        .child({ name: "hamur" })
        .info(`${call.method} ${url} ${status} ${duration}ms`, {
          fetch: inProcess ? "in-process" : "network",
          ...(cache ? { cache } : {}),
        })
    }
  }

  async function runCall<T>(call: FetchCall, state?: CallState): Promise<FetchAnswer<T>> {
    const { ctx, method, target, headers } = call
    const options = ctx.options
    const app =
      target.startsWith("/") && !target.startsWith("//")
        ? binding === undefined
          ? local?.()
          : serviceFetch(bindingService(binding, event))
        : undefined
    const origin = event?.url.origin ?? LOCAL_ORIGIN
    const trace = callerTrace(event)
    const cache = fetchCache
    const serverCache =
      cache && (method === "GET" || method === "HEAD") && options.serverCache ? options.serverCache : undefined
    const anonymous = serverCache !== undefined
    const service = app ? binding : undefined
    const key =
      event && (method === "GET" || method === "HEAD") && !options.signal && options.responseType !== "stream"
        ? `${anonymous ? "serverCache\n" : ""}${memoKey(method, target, app ? forwardedOf(headers, anonymous) : headers, service)}`
        : undefined
    const spanned = async <S>(
      work: (traced: { span?: RecordingSpan; link?: TraceLink } | undefined) => Promise<S>,
    ): Promise<S> => {
      const traced = trace ? traceCall(trace, method, target, app ? origin : undefined, headers) : undefined
      try {
        return await work(traced)
      } catch (error) {
        traced?.span?.recordException(error)
        throw error
      } finally {
        traced?.span?.end()
      }
    }
    // An in-process Response has no reason phrase; the one an HTTP/1.1 server would send keeps the message the same as in the browser.
    const answered = (response: Response) => call.answer<T>(response, app ? reasonPhrase : undefined)
    const sent = (signal?: AbortSignal, caller?: HamurEvent) =>
      spanned(async (traced) => send(call, app, traced, anonymous, signal, caller))
    const fetched = () => sent().then(buffered)
    const cached =
      cache &&
      serverCache &&
      (() =>
        abortable(
          cache({
            options: serverCache,
            binding: service,
            method,
            url: app ? `${origin}${target}` : target,
            headers,
            path: app ? appPathOf(target) : undefined,
            event,
            run: sent,
            ...(state ? { state: (value: FetchCacheState) => void (state.cache = value) } : {}),
          }),
          options.signal,
        ))
    const delivered = async (found: BufferedAnswer | Response) => {
      if (found instanceof Response) return answered(takeLive(found) ? found : await sent())
      const data = unseen<T>(call, found)
      if (!data) return answered(replayed(found))
      if (state) state.status = found.status
      return data
    }
    const mutated = method !== "GET" && method !== "HEAD" ? event : undefined
    if (mutated) clearMemo(mutated)
    if (key === undefined) {
      if (cached) return delivered(await cached())
      try {
        return await spanned(async (traced) => answered(await send(call, app, traced)))
      } finally {
        if (mutated) clearMemo(mutated)
      }
    }
    const kept = await memoized<BufferedAnswer | Response>(
      event!,
      FETCH_MEMO,
      key,
      cached || fetched,
      (stored) => !(stored instanceof Response) && stored.status >= 200 && stored.status <= 299,
    )
    return delivered(kept)
  }

  async function send(
    call: FetchCall,
    app: AppFetch | undefined,
    traced: { span?: RecordingSpan; link?: TraceLink } | undefined,
    anonymous = false,
    fill?: AbortSignal,
    caller?: HamurEvent,
  ): Promise<Response> {
    const { ctx, method, target, headers, body } = call
    const options = ctx.options
    const hookEvent = event ?? requestStore()?.event
    const found = hooks?.()
    const serverHooks =
      found && (hasHook(found, "fetch:request") || hasHook(found, "fetch:response")) ? found : undefined
    const own = caller ? [] : [options.signal, app ? event?.request.signal : undefined]
    const linked = caller ?? event
    const origin = event?.url.origin ?? LOCAL_ORIGIN
    const link = (request: Request) => {
      if (linked) linkRequest(request, linked)
      const asking = caller ?? hookEvent
      if (asking && collectsChecks()) linkAsker(request, { event: asking, runs: currentRuns(asking) })
      if (binding === undefined) linkTenant(request, caller ?? hookEvent)
    }

    async function attempt(signal: AbortSignal | undefined): Promise<FetchAttempt> {
      let request: Request | undefined
      if (app) {
        request = new Request(`${origin}${target}`, {
          method,
          headers: forwardedOf(headers, anonymous),
          body: body ?? null,
          signal,
        })
        link(request)
        if (traced?.link) linkTrace(request, traced.link)
      } else if (serverHooks && URL.canParse(target)) {
        request = new Request(target, { method, headers, body: body ?? null, signal })
      }
      if (request && serverHooks) {
        const before = anonymous
          ? { url: request.url, method: request.method, headers: new Headers(request.headers) }
          : undefined
        await hookEach(serverHooks, "fetch:request", async (hook) => {
          const replaced = await hook({ request: request!, ...(hookEvent ? { event: hookEvent } : {}) })
          if (replaced instanceof Request) {
            request = signal ? new Request(replaced, { signal }) : replaced
            if (app) link(request)
            if (app && traced?.link) linkTrace(request, traced.link)
          }
        })
        const refused = before && hookChange(before, request)
        if (refused) throw refused
      }
      const settled = request
      if (app && settled) noteSentRequest(call, settled)
      return {
        fetch: () =>
          app
            ? abortable(app(settled!), signal)
            : settled
              ? globalThis.fetch(settled)
              : globalThis.fetch(target, { method, headers, body: body ?? null, signal }),
        answered:
          settled && serverHooks
            ? (response: Response) =>
                hookEach(serverHooks, "fetch:response", (hook) =>
                  hook({ request: settled, response, ...(hookEvent ? { event: hookEvent } : {}) }),
                )
            : undefined,
      }
    }

    const response = await call.send({ signals: [...own, fill], attempt })
    if (app && cookies && !cookieless() && !anonymous && binding === undefined && !networkAnswers.has(response)) {
      const lines = response.headers.getSetCookie()
      if (lines.length) cookies.forward(lines, target, method)
    }

    traced?.span?.setAttribute("http.response.status_code", response.status)
    return response
  }

  /** The pathname below `app.baseURL` that names the implicit `path:` tag of an in-process call. */
  function appPathOf(target: string): string {
    const { pathname } = new URL(target, LOCAL_ORIGIN)
    return stripBase(pathname, (typeof baseURL === "function" ? baseURL() : baseURL) ?? "/") ?? pathname
  }

  return createFetchLoop({ baseURL, run }) as unknown as $Fetch<R>
}

let appFetch: AppFetch | undefined
let appBase: string | undefined
let appHooks: ReturnType<NonNullable<CreateFetchOptions["hooks"]>>

/** Called by the app handler so a bare `$fetch("/…")` on the server reaches it in process, below `baseURL`. */
export function setAppFetch(
  fetch: AppFetch | undefined,
  baseURL?: string,
  hooks?: ReturnType<NonNullable<CreateFetchOptions["hooks"]>>,
): void {
  appFetch = fetch
  appBase = baseURL
  appHooks = hooks
}

export const $fetch: $Fetch = /* @__PURE__ */ createFetch({
  local: () => appFetch,
  baseURL: () => appBase,
  hooks: () => appHooks,
})
