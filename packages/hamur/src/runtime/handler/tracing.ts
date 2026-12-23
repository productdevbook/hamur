import { type RequestInput } from "../../shared/request-input.ts"
import type { LoaderContext, LoaderRoute } from "../../app/loader.ts"
import type { MiddlewareRecord } from "../../app/middleware.ts"
import type { HamurEvent, RuntimeInfo } from "../../server/event.ts"
import type { MaybePromise } from "./compose.ts"
import type { Platform } from "./response.ts"
import { isRedirect, isRewrite } from "../../app/redirect.ts"
import { getRequestId } from "../../server/telemetry/request-id.ts"
import { addServerTiming, serverTimingValue } from "../../server/telemetry/server-timing.ts"
import {
  eventTrace,
  inSpan,
  isStreamBody,
  type RecordingSpan,
  type SpanAttributes,
  type TraceState,
  type Tracer,
} from "../../server/telemetry/trace.ts"
import { getRequestIP, getRequestURL } from "../../server/utils.ts"
import { relay } from "./document.ts"
import { rebodied, withHeaders } from "./response.ts"

/** What the spans and the request span read: the modules' middleware records, the runtime, the tracer and the request's route. */
export interface TracingContext {
  middleware: MiddlewareRecord[]
  runtime: RuntimeInfo
  lifetime: "process" | "request"
  readonly tracer: Tracer | undefined
  routeOf: (request: RequestInput) => string | undefined
}

export async function timed<T>(event: HamurEvent, name: string, work: () => MaybePromise<T>): Promise<T> {
  const begin = performance.now()
  try {
    return await work()
  } finally {
    addServerTiming(event, name, performance.now() - begin)
  }
}

/** `total` last, after an answer's own `Server-Timing` value. */
export function withServerTiming(response: Response, event: HamurEvent, start: number): Response {
  addServerTiming(event, "total", performance.now() - start)
  return withHeaders(response, [["server-timing", serverTimingValue(event, response.headers.get("server-timing"))!]])
}

/** The trace of a sampled request, else `undefined`: every span call site checks this one value. */
export const sampledTrace = (event: HamurEvent): TraceState | undefined => {
  const trace = eventTrace(event)
  return trace?.span ? trace : undefined
}

/** A thrown redirect or rewrite is navigation, not a failure: the span ends before it, so it records no exception. */
export async function notFailedByRedirect<T>(span: RecordingSpan, work: () => T | Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (isRedirect(error) || isRewrite(error)) span.end()
    throw error
  }
}

/** `route middleware <name>` spans around the modules' middleware records. */
export function tracedMiddleware(context: TracingContext, trace: TraceState | undefined): MiddlewareRecord[] {
  const { middleware } = context
  if (!trace) return middleware
  return middleware.map((record) => {
    const { load } = record
    return {
      ...record,
      load: async () => {
        const mod = await load()
        const fn = mod.default
        if (typeof fn !== "function") return mod
        const attributes = { "hamur.middleware": record.name }
        return {
          ...mod,
          default: (...args: unknown[]) =>
            inSpan(trace, `route middleware ${record.name}`, attributes, (span) =>
              notFailedByRedirect(span, () => fn(...args)),
            ),
        }
      },
    }
  })
}

/** `loader <route name>` spans around each loader of the chain. */
export function tracedLoaders(trace: TraceState | undefined, chain: LoaderRoute[]): LoaderRoute[] {
  if (!trace) return chain
  return chain.map((route) => {
    const { loader } = route
    if (!loader) return route
    return {
      ...route,
      loader: async () => {
        const mod = await loader()
        const load = mod.load
        if (typeof load !== "function") return mod
        return {
          ...mod,
          load: (ctx: LoaderContext) =>
            inSpan(trace, `loader ${route.name}`, { "hamur.route.name": route.name }, (span) =>
              notFailedByRedirect(span, () => load(ctx)),
            ),
        }
      },
    }
  })
}

/** `read <name>` span around one run of a read of the page; `owner` is its route or layout, `handler` the label of what it calls. */
export function tracedRead<T>(
  event: HamurEvent,
  { name, owner, handler }: { name: string; owner: string; handler: string | undefined },
  work: () => MaybePromise<T>,
): MaybePromise<T> {
  const trace = sampledTrace(event)
  if (!trace) return work()
  const attributes: SpanAttributes = {
    "hamur.route.name": owner,
    ...(handler === undefined ? {} : { "hamur.function": handler }),
  }
  return inSpan(trace, `read ${name}`, attributes, (span) => notFailedByRedirect(span, work))
}

/**
 * The request span's name and attributes. It ends now, when the answer's headers are ready; on node when the
 * preset has sent it; with `bodyTiming` when a streamed body is done. On cloudflare, vercel and netlify the queue is
 * flushed after that through `waitUntil`, a macrotask later, so the answer goes first.
 */
export function endRequestSpan(
  context: TracingContext,
  span: RecordingSpan,
  event: HamurEvent,
  request: RequestInput,
  response: Response,
  platform: Platform,
): Response {
  const { runtime, lifetime, tracer, routeOf } = context
  const route = routeOf(request)
  const url = getRequestURL(event)
  span.name = route ? `${request.method} ${route}` : request.method
  span.setAttributes({
    "http.request.method": request.method,
    "url.path": url.pathname,
    "url.scheme": url.protocol.slice(0, -1),
    ...(route ? { "http.route": route } : {}),
    "http.response.status_code": response.status,
    "server.address": url.hostname,
    "hamur.request.id": getRequestId(event),
  })
  const agent = request.headers.get("user-agent")
  if (agent) span.setAttribute("user_agent.original", agent)
  const address = getRequestIP(event)
  if (address) span.setAttribute("client.address", address)
  if (runtime.name === "cloudflare") {
    span.setAttribute("cloud.provider", "cloudflare")
    const ray = request.headers.get("cf-ray")
    if (ray) span.setAttribute("cloudflare.ray", ray)
  }
  if (response.status >= 500) span.setStatus("error")
  let done!: () => void
  const ended = new Promise<void>((resolve) => (done = resolve))
  if (lifetime === "request")
    event.waitUntil(
      ended.then(() => new Promise((resolve) => setTimeout(resolve, 0))).then(() => tracer!.processor.flush()),
    )
  const end = () => {
    span.end()
    done()
  }
  // a server may never read the body of a HEAD answer, so its span would never end
  if (tracer!.options.bodyTiming && request.method !== "HEAD" && isStreamBody(response)) return pipedBody(response, end)
  if (platform.afterSend) platform.afterSend(end)
  else end()
  return response
}

/** The answer with a body that calls `end` once it is closed, errored or cancelled; at once for no body. */
function pipedBody(response: Response, end: () => void): Response {
  if (response.body === null || response.status === 101) {
    end()
    return response
  }
  return rebodied(
    response,
    relay(response.body, "", () => "", end),
  )
}
