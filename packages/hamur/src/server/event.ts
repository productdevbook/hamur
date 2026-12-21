import { createConsoleSink, createLogger, type Logger } from "../log/index.ts"
import type { ErrorPhase, ErrorReporter, ErrorReportOptions } from "./error-context.ts"
import { getRequestId } from "./telemetry/request-id.ts"
import type { RequestNotes } from "../runtime/handler/notes.ts"
import type { AnswerMasks } from "./answer-mask.ts"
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

export interface CreateEventOptions {
  params?: Record<string, string | string[]>
  runtime?: RuntimeInfo
  waitUntil?: (promise: Promise<unknown>) => void
  /** Client address the preset knows, read by `getRequestIP`. */
  address?: string
  trustProxy?: boolean
  /** `server.requestIP`: what `getRequestIP(event)` without options reads. */
  requestIP?: RequestIPOptions
  /** `server.allowedHosts`: the forwarded hosts `getRequestURL` takes under `trustProxy`; any when unset. */
  allowedHosts?: string[] | true
  /** The public origin (`app.origin` or `HAMUR_ORIGIN`): the origin of `getRequestURL`, over `Host` and `x-forwarded-*`. */
  origin?: string
  maxBodySize?: number
  /** `server.originCheck.allow`, read by the WebSocket origin check; `undefined` when `server.originCheck` is `false`. */
  originAllow?: string[]
  /** The preset's WebSocket upgrade for this request; `data` is handed back to its socket handlers. */
  upgrade?: Upgrade
  /** The server's runtime config with its env references resolved, read by `useRuntimeConfig`. */
  runtimeConfig?: Record<string, unknown>
  /** `app.baseURL`, read by `feed` to resolve relative links. */
  baseURL?: string
  telemetry?: EventTelemetry
  globalCss?: () => readonly string[]
}

export type Upgrade = (data: unknown, headers: Headers) => boolean

export interface RequestIPOptions {
  xForwardedFor?: boolean
  trustedHops?: number
}

export interface EventInternals {
  address?: string
  trustProxy: boolean
  requestIP?: RequestIPOptions
  allowedHosts?: string[] | true
  origin?: string
  maxBodySize: number
  originAllow?: string[]
  upgrade?: Upgrade
  runtimeConfig?: Record<string, unknown>
  baseURL?: string
  rawBody?: Promise<Uint8Array | undefined>
  /** `fromNodeHandler` called `next()`: the server route step goes on to the stages after it. */
  passedOn?: boolean
  /** Who took the request stream itself: a body read as a stream or by the multipart parser cannot be read again. */
  bodyUse?: "stream" | "multipart"
  telemetry?: EventTelemetry
  requestId?: string
  log?: Logger
  /** The phase the request is in, shared with the cache forks of the event. */
  stage?: EventStage
  /** The request's trace while tracing is on, shared with the cache forks of the event. */
  trace?: TraceState
  /** The answer's `Server-Timing` entries while the feature is on, shared with the cache forks of the event. */
  timing?: ServerTiming
  /** The URLs of the app's global CSS for `useGlobalCss`, shared with the cache forks of the event. */
  globalCss?: () => readonly string[]
  /** Turns off the platform's idle timeout for this request (bun's `server.timeout(request, 0)`), so a long `tasks.http` run keeps its connection. */
  disableTimeout?: () => void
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
  /** Set while the loads of an `ensureStatic` page run; a read of the request calls it, and it throws at build. */
  staticGuard?: (what: string, stack: string | undefined) => void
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
  /** The answer is being made: a storage session is no longer written. */
  sessionsEnded?: boolean
  /** The app handler gave its answer back: `after()` without earlier after work runs at once. */
  handedOver?: boolean
}

export interface AnswerMarks {
  /** `noStore`, `bypassCache` or `leaveCache` ran for the answer: no cache keeps it. */
  noStore?: boolean
  /** An authorization check ran for the answer. */
  checked?: boolean
  /** Set by `bypassCache` and `leaveCache`: the request and its in-process calls read, write and join no cache. */
  bypassed?: boolean
  /** Set by the app handler once the answer is made, before its last headers and `beforeResponse`. */
  answered?: boolean
  /** Set after `beforeResponse`: whether the headers sent let a CDN, another shared cache or the browser keep the answer. */
  storable?: () => boolean
  /** The platform keeps the answer whatever its headers say: the request's path has `isr` on vercel. */
  keptByPlatform?: boolean
}

/** `route`: the matched server route pattern or page path, noted only while metrics are on. */
export interface EventStage {
  phase?: ErrorPhase
  route?: string
}

export const DEFAULT_MAX_BODY_SIZE = 1048576

const internals = new WeakMap<HamurEvent, EventInternals>()

export function eventInternals(event: HamurEvent): EventInternals {
  let state = internals.get(event)
  if (!state) internals.set(event, (state = { trustProxy: false, maxBodySize: DEFAULT_MAX_BODY_SIZE, answer: {} }))
  return state
}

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
  return (state.log = (state.telemetry?.logger ?? useLogger()).child(bindings))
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
  const report = event && eventInternals(event).telemetry?.report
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

/** Makes its headers at their first read, so `peekResponseHeaders` tells an answer nobody set a header for. */
class EventResponse {
  status = 200
  own: Headers | undefined = undefined

  get headers(): Headers {
    return (this.own ??= new Headers())
  }

  set headers(headers: Headers) {
    this.own = headers
  }
}

/** `event.response.headers` when something read or set them, else `undefined`; makes none. */
export function peekResponseHeaders({ response }: HamurEvent): Headers | undefined {
  return response instanceof EventResponse ? response.own : response.headers
}

// A class, so the lazy `log` getter lives on the prototype and an event allocates nothing for it.
class RequestEvent {
  request: Request
  url: URL
  method: string
  params: Record<string, string | string[]>
  context: HamurEvent["context"]
  response: HamurEvent["response"]
  waitUntil: (promise: Promise<unknown>) => void
  runtime: RuntimeInfo

  constructor(request: Request, options: CreateEventOptions) {
    this.request = request
    this.url = new URL(request.url)
    this.method = request.method
    this.params = options.params ?? {}
    this.context = {}
    this.response = new EventResponse()
    const wait = options.waitUntil
    this.waitUntil = (promise) => {
      const guarded = Promise.resolve(promise).catch((error) =>
        reportError(this.event, error, "background", { handled: false }),
      )
      wait?.(guarded)
    }
    this.runtime = options.runtime ?? { name: "unknown" }
  }

  private get event(): HamurEvent {
    return this as unknown as HamurEvent
  }

  get log(): Logger {
    return eventLog(this.event)
  }
}

export function createEvent(request: Request, options: CreateEventOptions = {}): HamurEvent {
  const event = new RequestEvent(request, options) as unknown as HamurEvent
  internals.set(event, {
    answer: {},
    address: options.address,
    trustProxy: options.trustProxy ?? false,
    requestIP: options.requestIP,
    allowedHosts: options.allowedHosts,
    origin: options.origin,
    maxBodySize: options.maxBodySize ?? DEFAULT_MAX_BODY_SIZE,
    originAllow: options.originAllow,
    upgrade: options.upgrade,
    runtimeConfig: options.runtimeConfig,
    baseURL: options.baseURL,
    telemetry: options.telemetry,
    globalCss: options.globalCss,
    ...(options.waitUntil ? { platformWaitUntil: true } : {}),
  })
  return event
}

/** True for an event made by `createEvent` or given internals with `eventInternals`. */
export function isEvent(value: unknown): value is HamurEvent {
  return typeof value === "object" && value !== null && internals.has(value as HamurEvent)
}
