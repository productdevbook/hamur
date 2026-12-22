import { HAMUR_E2421, HAMUR_W2038, HAMUR_W2039 } from "../../shared/diagnostics/texts/server.ts"
import type { Logger } from "../../log/index.ts"
import type { ReadonlySpan, SpanAttributes, SpanAttributeValue, SpanExporter } from "./trace.ts"
import { DiagnosticError, diagnostic } from "../../shared/diagnostic-link.ts"

export const OTLP_BATCH = 512
export const OTLP_TIMEOUT = 10_000
const RETRY_STATUS = new Set([429, 502, 503, 504])
const RETRY_AFTER_CAP = 5
const RETRY_DEFAULT = 1

/** `server.tracing.otlp`, `server.metrics.otlp` and `server.logOtlp`. */
export interface OtlpOptions {
  endpoint?: string
  headers?: Record<string, string>
  timeout?: number
}

export type OtlpEnv = Record<string, string | undefined>

/** The OTLP env names; a preset that hands `env` per request (cloudflare) has these passed on. */
export const OTLP_ENV = [
  "OTEL_EXPORTER_OTLP_ENDPOINT",
  "OTEL_EXPORTER_OTLP_TRACES_ENDPOINT",
  "OTEL_EXPORTER_OTLP_HEADERS",
  "OTEL_EXPORTER_OTLP_TRACES_HEADERS",
  "OTEL_EXPORTER_OTLP_METRICS_ENDPOINT",
  "OTEL_EXPORTER_OTLP_METRICS_HEADERS",
  "OTEL_EXPORTER_OTLP_LOGS_ENDPOINT",
  "OTEL_EXPORTER_OTLP_LOGS_HEADERS",
  "OTEL_EXPORTER_OTLP_TIMEOUT",
  "OTEL_EXPORTER_OTLP_PROTOCOL",
  "OTEL_SERVICE_NAME",
  "OTEL_RESOURCE_ATTRIBUTES",
]

export interface AnyValue {
  stringValue?: string
  boolValue?: boolean
  intValue?: string
  doubleValue?: number | string
  arrayValue?: { values: AnyValue[] }
  kvlistValue?: { values: Array<{ key: string; value: AnyValue }> }
}

export function anyValue(value: string | number | boolean): AnyValue {
  if (typeof value === "string") return { stringValue: value }
  if (typeof value === "boolean") return { boolValue: value }
  if (Number.isSafeInteger(value)) return { intValue: String(value) }
  if (Number.isFinite(value)) return { doubleValue: value }
  return { doubleValue: Number.isNaN(value) ? "NaN" : value > 0 ? "Infinity" : "-Infinity" }
}

function attributeValue(value: SpanAttributeValue): AnyValue {
  if (!Array.isArray(value)) return anyValue(value)
  return { arrayValue: { values: (value as Array<string | number | boolean>).map(anyValue) } }
}

export function keyValues(attributes: SpanAttributes): Array<{ key: string; value: AnyValue }> {
  const out: Array<{ key: string; value: AnyValue }> = []
  for (const [key, value] of Object.entries(attributes))
    if (value !== undefined && value !== null) out.push({ key, value: attributeValue(value) })
  return out
}

/** Milliseconds since the epoch (fractional) as a decimal string of nanoseconds, to the microsecond. */
export function unixNano(ms: number): string {
  return (BigInt(Math.round(ms * 1000)) * 1000n).toString()
}

const KIND = { internal: 1, server: 2, client: 3 } as const
const STATUS = { unset: 0, ok: 1, error: 2 } as const

function encodeSpan(span: ReadonlySpan) {
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    ...(span.parentSpanId ? { parentSpanId: span.parentSpanId } : {}),
    name: span.name,
    kind: KIND[span.kind],
    startTimeUnixNano: unixNano(span.startTime),
    endTimeUnixNano: unixNano(span.endTime),
    attributes: keyValues(span.attributes),
    events: span.events.map((event) => ({
      timeUnixNano: unixNano(event.time),
      name: event.name,
      attributes: keyValues(event.attributes ?? {}),
    })),
    status: {
      ...(span.status.message === undefined ? {} : { message: span.status.message }),
      code: STATUS[span.status.code],
    },
  }
}

/** An `ExportTraceServiceRequest` in the OTLP JSON mapping (hex ids, enums as numbers, int64 as decimal strings). */
export function encodeTraces(spans: ReadonlySpan[], resource: SpanAttributes) {
  const version = resource["telemetry.sdk.version"]
  return {
    resourceSpans: [
      {
        resource: { attributes: keyValues(resource) },
        scopeSpans: [
          {
            scope: { name: "hamur", ...(typeof version === "string" ? { version } : {}) },
            spans: spans.map(encodeSpan),
          },
        ],
      },
    ],
  }
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** `k=v,k2=v2` of `OTEL_EXPORTER_OTLP_HEADERS` and `OTEL_RESOURCE_ATTRIBUTES`; values percent-decoded. */
export function parsePairs(text: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of text?.split(",") ?? []) {
    const at = part.indexOf("=")
    if (at < 1) continue
    const key = part.slice(0, at).trim()
    if (key) out[key] = decode(part.slice(at + 1).trim())
  }
  return out
}

export function otlpEndpoint(
  config: OtlpOptions,
  env: OtlpEnv,
  signal: "traces" | "metrics" | "logs" = "traces",
): string | undefined {
  if (config.endpoint) return config.endpoint
  const own =
    signal === "traces"
      ? env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT
      : signal === "metrics"
        ? env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT
        : env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT
  if (own) return own
  const base = env.OTEL_EXPORTER_OTLP_ENDPOINT
  return base ? `${base.replace(/\/+$/, "")}/v1/${signal}` : undefined
}

const sleep = (seconds: number) => new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000))

function retryDelay(response: Response | undefined): number {
  const header = response?.headers.get("retry-after")?.trim()
  if (!header) return RETRY_DEFAULT
  const seconds = /^\d+$/.test(header) ? Number(header) : (Date.parse(header) - Date.now()) / 1000
  return Number.isFinite(seconds) ? Math.min(Math.max(seconds, 0), RETRY_AFTER_CAP) : RETRY_DEFAULT
}

type Attempt = { ok: true } | { ok: false; retry: boolean; response?: Response; reason: string }

/** What differs between the signals that share the poster: the log prefix, what is counted, and the env names and answer field they read. */
export interface OtlpSignal {
  label: "tracing" | "metrics" | "logs"
  noun: string
  rejectedKey: string
  rejectedNoun: string
  headersEnv: string
}

const selfTimed = new WeakSet<object>()

/** Marks an exporter whose `export` always ends: every attempt has the `timeout` of its options and there is one retry. */
export function timesItself<T extends object>(exporter: T): T {
  selfTimed.add(exporter)
  return exporter
}

export const isSelfTimed = (exporter: object): boolean => selfTimed.has(exporter)

/** Posts one encoded request with the headers, timeout and single retry both signals share. */
export function createOtlpPost(
  signal: OtlpSignal,
  options: OtlpOptions,
  endpoint: string,
  env: OtlpEnv,
  log: Logger,
): (body: string, count: number) => Promise<void> {
  const protocol = env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim()
  if (protocol && protocol !== "http/json") log.warn(diagnostic(HAMUR_W2038, { signal: signal.label, protocol }))
  const custom = options.headers ?? parsePairs(env[signal.headersEnv] ?? env.OTEL_EXPORTER_OTLP_HEADERS)
  const headers = new Headers()
  for (const [name, value] of Object.entries(custom)) {
    try {
      headers.set(name, value)
    } catch {
      log.warn(diagnostic(HAMUR_W2039, { signal: signal.label, name }))
    }
  }
  headers.set("content-type", "application/json")
  const envTimeout = Number(env.OTEL_EXPORTER_OTLP_TIMEOUT)
  const timeout = options.timeout ?? (Number.isInteger(envTimeout) && envTimeout > 0 ? envTimeout : OTLP_TIMEOUT)

  async function attempt(body: string): Promise<Attempt> {
    let response: Response
    try {
      response = await globalThis.fetch(endpoint, {
        method: "POST",
        headers,
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(timeout),
      })
    } catch (error) {
      const name = (error as { name?: string } | null)?.name
      if (name === "TimeoutError" || name === "AbortError")
        return { ok: false, retry: false, reason: `timed out after ${timeout} ms` }
      return {
        ok: false,
        retry: true,
        reason: `request failed (${(error as { code?: string } | null)?.code ?? name ?? "error"})`,
      }
    }
    if (response.ok) {
      const text = await response.text().catch(() => "")
      if (text) {
        try {
          const rejected = Number(
            ((JSON.parse(text) as { partialSuccess?: Record<string, number | string> }).partialSuccess ?? {})[
              signal.rejectedKey
            ] ?? 0,
          )
          if (rejected > 0) log.debug(`${signal.label}: the collector rejected ${rejected} ${signal.rejectedNoun}`)
        } catch {}
      }
      return { ok: true }
    }
    await response.body?.cancel().catch(() => {})
    return { ok: false, retry: RETRY_STATUS.has(response.status), response, reason: `HTTP ${response.status}` }
  }

  return async (body, count) => {
    let result = await attempt(body)
    if (!result.ok && result.retry) {
      await sleep(retryDelay(result.response))
      result = await attempt(body)
    }
    if (!result.ok) throw new DiagnosticError(HAMUR_E2421, { count, noun: signal.noun, reason: result.reason })
  }
}

const TRACES: OtlpSignal = {
  label: "tracing",
  noun: "spans",
  rejectedKey: "rejectedSpans",
  rejectedNoun: "spans",
  headersEnv: "OTEL_EXPORTER_OTLP_TRACES_HEADERS",
}

/** The trace exporter, or `undefined` when `otlp` is `false` or no endpoint is known. */
export function createOtlpExporter(
  config: false | OtlpOptions | undefined,
  env: OtlpEnv,
  log: Logger,
): SpanExporter | undefined {
  if (config === false) return undefined
  const options = config ?? {}
  const endpoint = otlpEndpoint(options, env)
  if (!endpoint) return undefined
  const post = createOtlpPost(TRACES, options, endpoint, env, log)
  const send = (spans: ReadonlySpan[], resource: SpanAttributes) =>
    post(JSON.stringify(encodeTraces(spans, resource)), spans.length)

  return timesItself<SpanExporter>({
    async export(spans, resource) {
      const batches: Array<Promise<void>> = []
      for (let at = 0; at < spans.length; at += OTLP_BATCH)
        batches.push(send(spans.slice(at, at + OTLP_BATCH), resource))
      const settled = await Promise.allSettled(batches)
      const failed = settled.find((result): result is PromiseRejectedResult => result.status === "rejected")
      if (failed) throw failed.reason
    },
  })
}
