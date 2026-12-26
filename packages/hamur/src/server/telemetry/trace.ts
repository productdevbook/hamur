import { attempt, type MaybePromise } from "../../shared/ready.ts"
import { currentOf, type RequestInput } from "../../shared/request-input.ts"
import { requestStore } from "../context.ts"
import type { HamurEvent } from "../event.ts"
import { eventInternals } from "../event.ts"
import { parsePairs, type OtlpEnv, type OtlpOptions } from "./otlp.ts"
import type { BatchProcessor } from "./processor.ts"
import { formatTraceparent, parseTraceparent, parseTracestate } from "./traceparent.ts"

export type SpanKind = "server" | "client" | "internal"
export type SpanAttributeValue = string | number | boolean | string[] | number[] | boolean[]
export type SpanAttributes = Record<string, SpanAttributeValue>

export interface Span {
  readonly traceId: string
  readonly spanId: string
  readonly sampled: boolean
  setAttribute(key: string, value: SpanAttributeValue): void
  setAttributes(attributes: SpanAttributes): void
  addEvent(name: string, attributes?: SpanAttributes): void
  recordException(error: unknown): void
  setStatus(code: "ok" | "error", message?: string): void
  end(): void
}

export interface ReadonlySpan {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  kind: SpanKind
  startTime: number
  endTime: number
  attributes: SpanAttributes
  events: Array<{ name: string; time: number; attributes?: SpanAttributes }>
  status: { code: "unset" | "ok" | "error"; message?: string }
}

export interface SpanExporter {
  export(spans: ReadonlySpan[], resource: SpanAttributes): Promise<void>
  shutdown?(): Promise<void>
}

/** The part of `AsyncLocalStorage` the handler uses; the preset hands in a factory. */
export interface AsyncContext<T> {
  run<R>(store: T, fn: () => R): R
  getStore(): T | undefined
}

/** `server.tracing` resolved, the parts the runtime reads. */
export interface TracingOptions {
  sample: number
  trustIncoming: boolean
  propagate: boolean | string[]
  serviceName?: string
  bodyTiming: boolean
}

/** `server.tracing` as the handler takes it; `HAMUR_TRACING` (`1`/`true`, `0`/`false`) overrides the switch only. */
export type TracingSetting = boolean | (Partial<TracingOptions> & { otlp?: false | OtlpOptions }) | undefined

/** What the build knows of the app and of Hamur, for the trace resource. */
export interface ResourceInfo {
  name?: string
  version?: string
  sdkVersion?: string
}

/** package.json under `OTEL_RESOURCE_ATTRIBUTES` under `OTEL_SERVICE_NAME` under `serviceName`; the sdk attributes are Hamur's. */
export function createResource(serviceName: string | undefined, info: ResourceInfo, env: OtlpEnv): SpanAttributes {
  return {
    "service.name": info.name || "hamur-app",
    ...(info.version ? { "service.version": info.version } : {}),
    ...parsePairs(env.OTEL_RESOURCE_ATTRIBUTES),
    ...(env.OTEL_SERVICE_NAME ? { "service.name": env.OTEL_SERVICE_NAME } : {}),
    ...(serviceName ? { "service.name": serviceName } : {}),
    "telemetry.sdk.name": "hamur",
    "telemetry.sdk.language": "webjs",
    ...(info.sdkVersion ? { "telemetry.sdk.version": info.sdkVersion } : {}),
  }
}

export function tracingOptions(setting: TracingSetting, env: string | undefined): TracingOptions | false {
  const value = env?.trim().toLowerCase()
  const on = value === "1" || value === "true" ? true : value === "0" || value === "false" ? false : !!setting
  if (!on) return false
  const config = typeof setting === "object" ? setting : {}
  return {
    sample: config.sample ?? 1,
    trustIncoming: config.trustIncoming ?? true,
    propagate: config.propagate ?? true,
    bodyTiming: config.bodyTiming ?? false,
    ...(config.serviceName === undefined ? {} : { serviceName: config.serviceName }),
  }
}

export interface Tracer {
  options: TracingOptions
  processor: BatchProcessor
}

/** One request's trace: `span` (the request span) only while sampled; `traceId`/`spanId` without it are an adopted unsampled parent, forwarded with flag `00`. */
export interface TraceState {
  tracer: Tracer
  sampled: boolean
  traceId?: string
  spanId?: string
  tracestate?: string
  span?: RecordingSpan
}

const now = () => performance.timeOrigin + performance.now()

function hex(bytes: Uint8Array): string {
  let out = ""
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0")
  return out
}

function randomId(length: 8 | 16): string {
  const bytes = new Uint8Array(length)
  do crypto.getRandomValues(bytes)
  while (bytes.every((byte) => byte === 0))
  return hex(bytes)
}

const noop = () => {}

export const NOOP_SPAN: Span = /* @__PURE__ */ Object.freeze({
  traceId: "0".repeat(32),
  spanId: "0".repeat(16),
  sampled: false,
  setAttribute: noop,
  setAttributes: noop,
  addEvent: noop,
  recordException: noop,
  setStatus: noop,
  end: noop,
})

function exceptionAttributes(error: unknown): SpanAttributes {
  if (error instanceof Error) {
    return {
      "exception.type": error.name,
      "exception.message": error.message,
      ...(error.stack ? { "exception.stacktrace": error.stack } : {}),
    }
  }
  return { "exception.type": typeof error, "exception.message": String(error) }
}

const copied = (value: SpanAttributeValue): SpanAttributeValue =>
  Array.isArray(value) ? (value.slice() as SpanAttributeValue) : value

const copiedAll = (attributes: SpanAttributes): SpanAttributes =>
  Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, copied(value)]))

export class RecordingSpan implements Span {
  readonly traceId: string
  readonly spanId: string
  readonly sampled = true
  readonly parentSpanId?: string
  name: string
  readonly kind: SpanKind
  readonly startTime = now()
  readonly attributes: SpanAttributes
  readonly events: ReadonlySpan["events"] = []
  status: ReadonlySpan["status"] = { code: "unset" }
  private ended = false
  private readonly processor: BatchProcessor

  constructor(
    processor: BatchProcessor,
    traceId: string,
    parentSpanId: string | undefined,
    name: string,
    kind: SpanKind,
    attributes: SpanAttributes = {},
  ) {
    this.processor = processor
    this.traceId = traceId
    this.spanId = randomId(8)
    if (parentSpanId !== undefined) this.parentSpanId = parentSpanId
    this.name = name
    this.kind = kind
    this.attributes = copiedAll(attributes)
  }

  setAttribute(key: string, value: SpanAttributeValue): void {
    if (!this.ended) this.attributes[key] = copied(value)
  }

  setAttributes(attributes: SpanAttributes): void {
    if (!this.ended) Object.assign(this.attributes, copiedAll(attributes))
  }

  addEvent(name: string, attributes?: SpanAttributes): void {
    if (!this.ended)
      this.events.push({ name, time: now(), ...(attributes ? { attributes: copiedAll(attributes) } : {}) })
  }

  recordException(error: unknown): void {
    this.addEvent("exception", exceptionAttributes(error))
    this.setStatus("error", error instanceof Error ? error.message : String(error))
  }

  setStatus(code: "ok" | "error", message?: string): void {
    if (!this.ended) this.status = message === undefined || code === "ok" ? { code } : { code, message }
  }

  end(): void {
    if (this.ended) return
    this.ended = true
    const span: ReadonlySpan = {
      traceId: this.traceId,
      spanId: this.spanId,
      ...(this.parentSpanId !== undefined ? { parentSpanId: this.parentSpanId } : {}),
      name: this.name,
      kind: this.kind,
      startTime: this.startTime,
      endTime: now(),
      attributes: this.attributes,
      events: this.events,
      status: this.status,
    }
    this.processor.onEnd(span)
  }
}

/** A child of the request span of `trace`, which must be sampled. */
export function startSpan(
  trace: TraceState,
  name: string,
  kind: SpanKind = "internal",
  attributes?: SpanAttributes,
): RecordingSpan {
  return new RecordingSpan(trace.tracer.processor, trace.traceId!, trace.span!.spanId, name, kind, attributes)
}

/** Runs `work` inside a child span of `trace`; a throw is recorded on it and rethrown. */
export async function inSpan<T>(
  trace: TraceState,
  name: string,
  attributes: SpanAttributes | undefined,
  work: (span: RecordingSpan) => T | Promise<T>,
  kind: SpanKind = "internal",
): Promise<T> {
  return spanResult(trace, name, attributes, work, kind)
}

export function spanResult<T>(
  trace: TraceState,
  name: string,
  attributes: SpanAttributes | undefined,
  work: (span: RecordingSpan) => MaybePromise<T>,
  kind: SpanKind = "internal",
): MaybePromise<T> {
  const span = startSpan(trace, name, kind, attributes)
  return attempt(
    () => work(span),
    (value) => {
      span.end()
      return value
    },
    (error) => {
      try {
        span.recordException(error)
      } finally {
        span.end()
      }
      throw error
    },
  )
}

/** What an in-process call hands the inner request: the caller's decision and, with ids, the parent span. */
export interface TraceLink {
  sampled: boolean
  traceId?: string
  spanId?: string
  tracestate?: string
}

const links = /* @__PURE__ */ new WeakMap<Request, TraceLink>()

export function linkTrace(request: Request, link: TraceLink): void {
  links.set(request, link)
}

const unsampled = /* @__PURE__ */ new WeakMap<Tracer, TraceState>()

/** The request's trace, decided once: an in-process caller's, else a trusted incoming `traceparent`, else a new trace when `Math.random() < sample`. */
export function startTrace(tracer: Tracer, request: RequestInput): TraceState {
  const current = currentOf(request)
  const link = current && links.get(current)
  let parent: { traceId?: string; spanId?: string; sampled: boolean } | undefined = link
  let tracestate = link?.tracestate
  if (!link && tracer.options.trustIncoming) {
    const incoming = parseTraceparent(request.headers.get("traceparent"))
    if (incoming) {
      parent = { traceId: incoming.traceId, spanId: incoming.parentId, sampled: incoming.sampled }
      tracestate = parseTracestate(request.headers.get("tracestate"))
    }
  }
  const sampled = parent ? parent.sampled : Math.random() < tracer.options.sample
  if (!sampled) {
    if (parent?.traceId === undefined) {
      let state = unsampled.get(tracer)
      if (!state) unsampled.set(tracer, (state = Object.freeze({ tracer, sampled: false })))
      return state
    }
    return {
      tracer,
      sampled: false,
      traceId: parent.traceId,
      spanId: parent.spanId,
      ...(tracestate !== undefined ? { tracestate } : {}),
    }
  }
  const traceId = parent?.traceId ?? randomId(16)
  const span = new RecordingSpan(tracer.processor, traceId, parent?.spanId, request.method, "server")
  return {
    tracer,
    sampled: true,
    traceId,
    spanId: span.spanId,
    ...(tracestate !== undefined ? { tracestate } : {}),
    span,
  }
}

let enabled = false

/** Called by a handler made with tracing on; until then `callerTrace` returns at its first line. */
export function enableTracing(): void {
  enabled = true
}

const streamed = /* @__PURE__ */ new WeakSet<Response>()

/** Marks an answer whose body Hamur built from a `ReadableStream` (streaming SSR, a returned stream), the only bodies `bodyTiming` and the after tasks wait for. */
export function markStreamBody<R extends Response>(response: R): R {
  streamed.add(response)
  return response
}

export function isStreamBody(response: Response): boolean {
  return streamed.has(response)
}

/** The trace of the request running now, from the request context; `undefined` with tracing off. */
export function activeTrace(): TraceState | undefined {
  return requestStore()?.trace
}

/** The trace of `event`, set by its handler while tracing is on. */
export function eventTrace(event: HamurEvent): TraceState | undefined {
  return eventInternals(event).trace
}

/** The trace an outgoing call carries: the event's, else the async context's. */
export function callerTrace(event: HamurEvent | undefined): TraceState | undefined {
  if (!enabled) return undefined
  return event ? (eventTrace(event) ?? activeTrace()) : activeTrace()
}

/** Whether a network call to `url` carries `traceparent`. */
export function propagatesTo(trace: TraceState, url: URL): boolean {
  const { propagate } = trace.tracer.options
  return propagate === true || (Array.isArray(propagate) && propagate.includes(url.origin))
}

/** The `traceparent` (and adopted `tracestate`) an outgoing call sends with `spanId` as its parent, when the trace has ids. */
export function outgoingHeaders(trace: TraceState, spanId: string | undefined): Array<[string, string]> {
  const parentId = spanId ?? trace.spanId
  if (trace.traceId === undefined || parentId === undefined) return []
  const headers: Array<[string, string]> = [["traceparent", formatTraceparent(trace.traceId, parentId, trace.sampled)]]
  if (trace.tracestate !== undefined) headers.push(["tracestate", trace.tracestate])
  return headers
}

/** Runs `fn` in a child span of the request; off or not sampled, `fn` gets the frozen `NOOP_SPAN`. */
export async function withSpan<T>(
  name: string,
  fn: (span: Span) => T | Promise<T>,
  options?: { event?: HamurEvent; kind?: SpanKind; attributes?: SpanAttributes },
): Promise<T> {
  const trace = options?.event ? eventTrace(options.event) : activeTrace()
  if (!trace?.span) return fn(NOOP_SPAN)
  return inSpan(trace, name, options?.attributes, fn, options?.kind)
}
