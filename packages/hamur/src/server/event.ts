import { requestOf, type RequestInput } from "../shared/request-input.ts"
import { createConsoleSink, createLogger, type Logger } from "../log/index.ts"
import type { ErrorPhase, ErrorReporter, ErrorReportOptions } from "./error-context.ts"
import { getRequestId } from "./telemetry/request-id.ts"
import type { FunctionFailure } from "../runtime/function.ts"
import type { RequestNotes } from "../runtime/handler/notes.ts"
import type { AnswerMasks } from "./answer-mask.ts"
import { requestHeaders } from "./static-guard.ts"
import type { CacheFill } from "./cache.ts"
import type { Deadline } from "./deadline.ts"
import type { DraftBuild, DraftState } from "./draft.ts"
import type { RequestMemo } from "./memo.ts"
import type { ServerTiming } from "./telemetry/server-timing.ts"
import type { TraceState } from "./telemetry/trace.ts"
import type { RouteRule } from "../shared/route-rules.ts"
import type { SiteConfig } from "../shared/site.ts"
import type { TenantResolver } from "./tenant-source.ts"

/** What middleware puts on `event.context`; an app or module augments it with `declare module "hamur/server"`. */
export interface HamurEventContext {
  /** The request's CSP nonce, read by the document when valid. */
  nonce?: string
  /** Set by `requireBasicAuth`, `basicAuth` and the `basicAuth` route rule once the credentials passed. */
  basicAuth?: { username: string }
  /** Set when the request's `user-agent` matches `app.htmlLimitedBots`, so its page is buffered. */
  htmlLimitedBot?: true
  /** One more segment of every route-rule and handler cache key, and the one context key a cache fork keeps (`locale:fr`). */
  cacheVariant?: string
}

/** The platform bindings on `event.runtime.env` (Cloudflare bindings, the Vercel and Netlify env); augmented the same way. */
export interface HamurRuntimeEnv {}

/** `env` is `Record<string, unknown>` and optional until an app or the cloudflare typegen gives `HamurRuntimeEnv` a member; then it is that interface, always present. */
type RuntimeEnvField = keyof HamurRuntimeEnv extends never
  ? { env?: Record<string, unknown> }
  : { env: HamurRuntimeEnv }

/** The `ExecutionContext` of a Cloudflare call (or `hamur dev`'s stand-in), typed structurally. */
export interface RuntimeExecutionContext {
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException?(): void
}

/** The Workers `caches` object, typed structurally. */
/** What the server builds and reads inside Hamur; `HamurEvent["runtime"]` is this seen through the augmented `HamurRuntimeEnv`. */
export interface RuntimeInfo {
  name: string
  env?: Record<string, unknown>
  ctx?: RuntimeExecutionContext
  caches?: RuntimeCacheStorage
}

/** The one place the augmented public `runtime` is read as Hamur's own `RuntimeInfo`. */
export const runtimeInfo = (event: HamurEvent): RuntimeInfo => event.runtime as unknown as RuntimeInfo

export interface RuntimeCacheStorage {
  readonly default?: unknown
  open(name: string): Promise<unknown>
}

export interface HamurEvent {
  request: Request
  url: URL
  method: string
  params: Record<string, string | string[]>
  context: HamurEventContext & Record<string, unknown>
  response: { status: number; statusText?: string; headers: Headers }
  waitUntil(promise: Promise<unknown>): void
  runtime: { name: string; ctx?: RuntimeExecutionContext; caches?: RuntimeCacheStorage } & RuntimeEnvField
  /** The server logger's child bound with the request id, made on first read. */
  readonly log: Logger
}

/** What the handler shares with every event it makes: one object per handler, not per request. */
export interface EventTelemetry {
  logger: Logger
  requestIdHeader: string
  /** Logs an error once and runs the `error` hooks. */
  report?: ErrorReporter
}

/** What a handler gives every event it makes, settled at its start: one object per handler, not per request. */
export interface EventSettings {
  trustProxy: boolean
  /** `server.requestIP`: what `getRequestIP(event)` without options reads. */
  requestIP?: RequestIPOptions
  /** `server.allowedHosts`: the forwarded hosts `getRequestURL` takes under `trustProxy`; any when unset. */
  allowedHosts?: string[] | true
  /** The public origin (`app.origin` or `HAMUR_ORIGIN`): the origin of `getRequestURL`, over `Host` and `x-forwarded-*`. */
  origin?: string
  /** `server.maxBodySize`, the limit an event starts with. */
  maxBodySize: number
  /** `server.originCheck.allow`, read by the WebSocket origin check; `undefined` when `server.originCheck` is `false`. */
  originAllow?: string[]
  /** The server's runtime config with its env references resolved, read by `useRuntimeConfig`. */
  runtimeConfig?: Record<string, unknown>
  /** `app.baseURL`, read by `feed` to resolve relative links. */
  baseURL?: string
  telemetry?: EventTelemetry
  /** The URLs of the app's global CSS for `useGlobalCss`. */
  globalCss?: () => readonly string[]
  /** `app.htmlLimitedBots`: the `user-agent` that sets `event.context.htmlLimitedBot`. */
  htmlLimitedBots?: RegExp
  /** The header the preset's CDN reads before `cache-control`. */
  cdnCacheHeader?: string
  /** A page or a layout of the app has reads, so what a memoized call says of caches is noted. */
  pageReads?: boolean
}

/** What one request gives its event beside itself. */
export interface EventCall {
  params?: Record<string, string | string[]>
  runtime?: RuntimeInfo
  waitUntil?: (promise: Promise<unknown>) => void
  /** Client address the preset knows, read by `getRequestIP`. */
  address?: string
  /** The preset's WebSocket upgrade; `data` is handed back to its socket handlers. */
  upgrade?: Upgrade
  /** The request as the platform gave it, when the event is made for another one. */
  native?: Request
}

export interface CreateEventOptions extends Partial<EventSettings>, EventCall {}

/** `request` is the one the platform gave. */
export type Upgrade = (data: unknown, headers: Headers, request: Request) => boolean

export interface RequestIPOptions {
  xForwardedFor?: boolean
  trustedHops?: number
}

export interface EventInternals {
  /** The handler's own object, so a change for one event is a new object in its place. */
  settings: EventSettings
  /** The request as the platform gave it, which its `upgrade` and `disableTimeout` take. */
  native: RequestInput
  address?: string
  /** The limit of this request's body, which a route rule and `assertBodySize` change. */
  maxBodySize: number
  upgrade?: Upgrade
  rawBody?: Promise<Uint8Array | undefined>
  /** `fromNodeHandler` called `next()`: the server route step goes on to the stages after it. */
  passedOn?: boolean
  /** Who took the request stream itself: a body read as a stream or by the multipart parser cannot be read again. */
  bodyUse?: "stream" | "multipart"
  requestId?: string
  log?: Logger
  /** The phase the request is in, shared with the cache forks of the event. */
  stage?: EventStage
  /** The request's trace while tracing is on, shared with the cache forks of the event. */
  trace?: TraceState
  /** The answer's `Server-Timing` entries while the feature is on, shared with the cache forks of the event. */
  timing?: ServerTiming
  /** Turns off the platform's idle timeout for this request (bun's `server.timeout(request, 0)`), so a long `tasks.http` run keeps its connection. */
  disableTimeout?: (request: Request) => void
  /** Writes a `103 Early Hints` with these `Link` values (node); the other presets leave it unset. */
  earlyHints?: (link: string[]) => void
  /** The platform gave the event a `waitUntil` (cloudflare, vercel, netlify); on bun and node it has none. */
  platformWaitUntil?: boolean
  /** Set by `cacheFork`: the event is a cache fork, which carries no cookie unless the cache varies on it. */
  cacheFork?: boolean
  /** The fill a cache fork runs, which `cacheTag` and nested cached reads add tags to. */
  cacheFill?: CacheFill
  /** The fills of cached functions given this event by code that runs for no request of it, while they run. */
  givenFills?: Set<CacheFill>
  /** The request's `timeout`, while a route rule or the handler set one. */
  deadline?: Deadline
  /** On the upgrade event of a JSON-RPC socket, the peer's lifetime: `ctx.signal` of the methods it calls. */
  socketSignal?: AbortSignal
  /** The merged route rule the app handler matched for the request, what `getRouteRules` answers. */
  routeRule?: RouteRule
  /** `routeRule` as `getRouteRules` gives it, made on the first read. */
  frozenRouteRule?: Readonly<RouteRule>
  /** In dev, the pattern of the route rule that caches this request's answer; its cache fork warns about the reads it drops. */
  cachePattern?: string
  /** Set while the reads of an `ensureStatic` page run; a read of the request calls it, and it throws at build. */
  staticGuard?: (what: string, stack: string | undefined) => void
  /** The app callback for errors from in-process calls. The event is supplied only on failure. */
  functionFailure?: FunctionFailure
  /** What `getCallContext` answers, set by the app handler. */
  actionCall?: () => { name: string; calledFrom: "fetch" | "form" | "route" } | undefined
  /** The draft state of a request that carried a cookie, in an app with a key; `enabled` when it was a valid draft cookie. */
  draft?: DraftState
  /** Set by the app handler for each request it serves: what `useDraftMode` makes the state of where `draft` is unset. */
  draftBuild?: DraftBuild
  /** What caches may do with the answer; an event made from another for the same answer holds the same object, so a mark set on either counts for both. */
  answer: AnswerMarks
  /** The request's memoized reads, made at the first one; a cache fork starts without one. */
  memo?: RequestMemo
  /** The tenant the app handler resolved for the request, shared with its cache forks; `null` for the base site. */
  tenant?: SiteConfig | null
  /** An `x-forwarded-host` `server.allowedHosts` does not list, which the tenant source answered with a tenant. */
  admittedHost?: string
  /** The origin `ownRequestURL` gives an in-process request of an app with tenants: that of the request it was made in. */
  ownOrigin?: string
  /** What `unownedRequestHost` says of the request this in-process call or cache fork was made in. */
  unownedHost?: boolean
  /** The request from outside that this in-process call or cache fork was made for, `null` when no request made it; unset for the request itself. */
  client?: HamurEvent | null
  /** The tenants of the app whose handler serves the request, shared with its cache forks. */
  tenantResolver?: TenantResolver
  /** The answer steps asked for so far, on an event the app handler made: what `ask` adds to. */
  masks?: AnswerMasks
  /** What the app handler's steps leave for each other. */
  notes?: RequestNotes
  /** Set by `hamur/test`: the value the read `name` of a page or a layout (`level`, its key in `payload.reads`) gives instead of its call. */
  givenRead?: (level: string, name: string) => { value: unknown } | undefined
  /** The answer is being made: a storage session is no longer written. */
  sessionsEnded?: boolean
  /** The app handler gave its answer back: `after()` without earlier after work runs at once. */
  handedOver?: boolean
  /** A middleware calling next() can still have a synchronous finally to run. */
  insideNext?: boolean
}

export interface AnswerMarks {
  /** `noStore`, `bypassCache` or `leaveCache` ran for the answer: no cache keeps it. */
  noStore?: boolean
  /** With `noStore`, a read of the page asked for it: no header written later, a `beforeResponse` hook's too, takes it back. */
  readNoStore?: boolean
  /** An authorization check ran for the answer. */
  checked?: boolean
  /** Set by `bypassCache` and `leaveCache`: the request and its in-process calls read, write and join no cache. */
  bypassed?: boolean
  /** Set by the app handler once the answer is made, before its last headers and `beforeResponse`. */
  answered?: boolean
  /** Set after `beforeResponse`: whether the headers sent let a CDN, another shared cache or the browser keep the answer. */
  storable?: () => boolean
  /** The platform keeps the answer whatever its headers say: the request came through a prerender function of vercel. */
  keptByPlatform?: boolean
  /** With `keptByPlatform`, the app path the platform keeps the answer under, before any rewrite. */
  keptPath?: string
  /** An access rule covers the path, or a path the request was rewritten to: only the app's own cache may keep the answer. */
  guarded?: boolean
}

/** `route`: the matched server route pattern or page path, noted only while metrics are on. */
export interface EventStage {
  phase?: ErrorPhase
  route?: string
}

export const DEFAULT_MAX_BODY_SIZE = 1048576

export const eventSettings = (options: Partial<EventSettings>): EventSettings => ({
  trustProxy: options.trustProxy ?? false,
  requestIP: options.requestIP,
  allowedHosts: options.allowedHosts,
  origin: options.origin,
  maxBodySize: options.maxBodySize ?? DEFAULT_MAX_BODY_SIZE,
  originAllow: options.originAllow,
  runtimeConfig: options.runtimeConfig,
  baseURL: options.baseURL,
  telemetry: options.telemetry,
  globalCss: options.globalCss,
  htmlLimitedBots: options.htmlLimitedBots,
  cdnCacheHeader: options.cdnCacheHeader,
  pageReads: options.pageReads,
})

/** The internals of the events that are plain objects: a cache fork, a test's own event. */
const plainInternals = new WeakMap<object, EventInternals>()

export function eventInternals(event: HamurEvent): EventInternals {
  const own = RequestEvent.internals(event) ?? plainInternals.get(event)
  if (own) return own
  const settings = eventSettings({})
  const made: EventInternals = { settings, native: event.request, maxBodySize: settings.maxBodySize, answer: {} }
  plainInternals.set(event, made)
  return made
}

/** The headers set on `event.response`, or `undefined` when nothing read them yet; makes none. */
export const writtenHeaders = (event: HamurEvent): Headers | undefined => EventResponse.written(event.response, false)

/** Keep a live list across user code, detached from any earlier middleware snapshot. */
export const heldHeaders = (event: HamurEvent): Headers | undefined => EventResponse.written(event.response, true)

/** `event.context`, or `undefined` when nothing read it yet; makes none. */
export const madeContext = (event: HamurEvent): HamurEvent["context"] | undefined => RequestEvent.madeContext(event)

let serverLogger: Logger | undefined

/** Called by the app handler with its logger, so `useLogger()` without an event reaches it. */
export function setServerLogger(logger: Logger): void {
  serverLogger = logger
}

/** Without an event the server logger, with one `event.log`. */
export function useLogger(event?: HamurEvent): Logger {
  if (event) return event.log
  return (serverLogger ??= createLogger({ sink: createConsoleSink("json") }))
}

/** The event's logger, made on first read: its handler's logger (else the server logger) bound with `reqId`, and `traceId`/`spanId` while sampled. */
export function eventLog(event: HamurEvent): Logger {
  const state = eventInternals(event)
  if (state.log) return state.log
  const span = state.trace?.span
  const bindings = span
    ? { reqId: getRequestId(event), traceId: span.traceId, spanId: span.spanId }
    : { reqId: getRequestId(event) }
  return (state.log = (state.settings.telemetry?.logger ?? useLogger()).child(bindings))
}

/** The phase box of the event; the handler sets it as the request moves on and the error context reads it. */
export function eventStage(event: HamurEvent): EventStage {
  return (eventInternals(event).stage ??= {})
}

/** Reports through the event's handler (one log record, then the `error` hooks); without one it only logs. */
export function reportError(
  event: HamurEvent | undefined,
  error: unknown,
  phase: ErrorPhase,
  options?: ErrorReportOptions,
): Promise<void> {
  const report = event && eventInternals(event).settings.telemetry?.report
  if (event && report) return report(error, event, phase, options)
  const status =
    typeof error === "object" && error !== null && typeof (error as { status?: unknown }).status === "number"
      ? (error as { status: number }).status
      : 500
  ;(event?.log ?? useLogger()).child({ name: "hamur" }).error(error, undefined, { phase, status })
  return Promise.resolve()
}

/** Reports an error the code caught and handled itself: logged once, then the `error` hooks run through `waitUntil` with phase `"user"`. */
export function captureError(event: HamurEvent, error: unknown, options: { tags?: Record<string, string> } = {}): void {
  const tags = options.tags ? { ...options.tags } : undefined
  void reportError(event, error, "user", { handled: false, ...(tags ? { tags } : {}) })
}

class EventResponse {
  status = 200
  statusText: string | undefined = undefined
  #headers: Headers | undefined = undefined
  #shared = false
  #exposed = false

  /** Writes detach from the last mark. Once a caller holds the native Headers it can write through any alias. */
  static writable(response: HamurEvent["response"]): Headers {
    if (!(#headers in response)) return response.headers
    if (response.#shared) {
      response.#shared = false
      response.#headers = new Headers(response.#headers)
    }
    return (response.#headers ??= new Headers())
  }

  static mark({ response }: HamurEvent, retain: boolean): Headers | undefined {
    if (#headers in response && !response.#exposed) {
      if (retain || response.#headers) response.#shared = true
      return response.#headers
    }
    return retain ? new Headers(response.headers) : undefined
  }

  static written(response: HamurEvent["response"], hold: boolean): Headers | undefined {
    if (!(#headers in response)) return response.headers
    return hold && response.#shared ? EventResponse.writable(response) : response.#headers
  }

  get headers(): Headers {
    this.#exposed = true
    return EventResponse.writable(this)
  }

  set headers(headers: Headers) {
    this.#shared = false
    this.#exposed = true
    this.#headers = headers
  }
}

/** For an immediate internal write only. Never hand this reference to user code. */
export const writableHeaders = (event: HamurEvent): Headers => EventResponse.writable(event.response)

/** The identity of the last write. For middleware, keep the old values even when app code holds the headers. */
export const markHeaders = EventResponse.mark

type WaitUntil = (promise: Promise<unknown>) => void

/** Accessors on the prototype over private fields: a field nobody reads is never made, and every event has one shape. */
class RequestEvent {
  #input: RequestInput
  method: string
  runtime: RuntimeInfo
  /** The request the event was made for, whatever `request` holds since. */
  #first: RequestInput
  #wait: WaitUntil | undefined
  #internals: EventInternals
  #url: URL | undefined = undefined
  #params: Record<string, string | string[]> | undefined
  #context: HamurEvent["context"] | undefined = undefined
  #response: HamurEvent["response"] | undefined = undefined
  #waitUntil: WaitUntil | undefined = undefined

  constructor(request: RequestInput, settings: EventSettings, call: EventCall) {
    this.#input = request
    this.method = request.method
    this.runtime = call.runtime ?? { name: "unknown" }
    this.#first = request
    this.#wait = call.waitUntil
    this.#params = call.params
    this.#internals = {
      settings,
      native: call.native ?? request,
      address: call.address,
      maxBodySize: settings.maxBodySize,
      upgrade: call.upgrade,
      platformWaitUntil: call.waitUntil !== undefined,
      answer: {},
    }
  }

  static input(event: HamurEvent): RequestInput {
    const own: object = event
    return #input in own ? own.#input : event.request
  }

  get request(): Request {
    return requestOf(this.#input)
  }

  set request(request: Request) {
    this.#input = request
  }

  static internals(event: object): EventInternals | undefined {
    return #internals in event ? event.#internals : undefined
  }

  static madeContext(event: HamurEvent): HamurEvent["context"] | undefined {
    const own: object = event
    return #context in own ? own.#context : event.context
  }

  get url(): URL {
    return (this.#url ??= new URL(this.#first.url))
  }

  set url(url: URL) {
    this.#url = url
  }

  get params(): Record<string, string | string[]> {
    return (this.#params ??= {})
  }

  set params(params: Record<string, string | string[]>) {
    this.#params = params
  }

  get context(): HamurEvent["context"] {
    if (this.#context) return this.#context
    const { htmlLimitedBots } = this.#internals.settings
    const limited = htmlLimitedBots?.test(requestHeaders(this.#first).get("user-agent") ?? "")
    return (this.#context = limited ? { htmlLimitedBot: true } : {})
  }

  set context(context: HamurEvent["context"]) {
    this.#context = context
  }

  get response(): HamurEvent["response"] {
    return (this.#response ??= new EventResponse())
  }

  set response(response: HamurEvent["response"]) {
    // The headers accessor is on the prototype, so a spread of `event.response` has none.
    response.headers ??= this.response.headers
    this.#response = response
  }

  get waitUntil(): WaitUntil {
    return (this.#waitUntil ??= (promise) => {
      const guarded = Promise.resolve(promise).catch((error) =>
        reportError(this.#event, error, "background", { handled: false }),
      )
      this.#wait?.(guarded)
    })
  }

  set waitUntil(waitUntil: WaitUntil) {
    this.#waitUntil = waitUntil
  }

  get log(): Logger {
    return eventLog(this.#event)
  }

  get #event(): HamurEvent {
    return this as unknown as HamurEvent
  }
}

export function inputOf(event: HamurEvent): RequestInput {
  return RequestEvent.input(event)
}

/** The event of `request` for a handler that keeps its `settings`. */
export function requestEvent(request: RequestInput, settings: EventSettings, call: EventCall): HamurEvent {
  return new RequestEvent(request, settings, call) as unknown as HamurEvent
}

export function createEvent(request: Request, options: CreateEventOptions = {}): HamurEvent {
  return requestEvent(request, eventSettings(options), options)
}

/** True for an event made by `createEvent` or given internals with `eventInternals`. */
export function isEvent(value: unknown): value is HamurEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    (RequestEvent.internals(value) ?? plainInternals.get(value)) !== undefined
  )
}
