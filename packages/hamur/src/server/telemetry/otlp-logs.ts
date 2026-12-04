import { sanitize, type Logger, type LogLevel, type LogRecord, type LogSink } from "../../log/index.ts"
import {
  anyValue,
  createOtlpPost,
  keyValues,
  otlpEndpoint,
  unixNano,
  type AnyValue,
  type OtlpEnv,
  type OtlpOptions,
  type OtlpSignal,
} from "./otlp.ts"
import type { SpanAttributes } from "./trace.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { perOwner } from "../in-flight.ts"

export const LOG_BATCH = 512
export const LOG_FLUSH_DELAY = 5000
const MAX_HELD = 4096
const WARN_EVERY = 60_000

/** `server.logOtlp` as an object. */
export interface OtlpLogsOptions extends OtlpOptions {
  batch?: number
}

export interface OtlpLogsContext {
  resource: SpanAttributes
  /** Runs the timer's creation and every export outside the request's async context. */
  detach?: <R>(fn: () => R) => R
  /** False on presets that flush after each request: no timer lives past the answer. */
  timer?: boolean
}

const LOGS: OtlpSignal = {
  label: "logs",
  noun: "log records",
  rejectedKey: "rejectedLogRecords",
  rejectedNoun: "log records",
  headersEnv: "OTEL_EXPORTER_OTLP_LOGS_HEADERS",
}

const SEVERITY: Record<LogLevel, [number, string]> = {
  trace: [1, "TRACE"],
  debug: [5, "DEBUG"],
  info: [9, "INFO"],
  warn: [13, "WARN"],
  error: [17, "ERROR"],
  fatal: [21, "FATAL"],
}

const HEX_TRACE = /^[0-9a-f]{32}$/
const HEX_SPAN = /^[0-9a-f]{16}$/
const RECORD_KEYS = new Set(["name", "traceId", "spanId"])

function toAnyValue(value: unknown): AnyValue {
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toAnyValue) } }
  if (value !== null && typeof value === "object")
    return { kvlistValue: { values: Object.entries(value).map(([key, item]) => ({ key, value: toAnyValue(item) })) } }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return anyValue(value)
  return {}
}

function attributesOf(record: LogRecord): Array<{ key: string; value: AnyValue }> {
  const merged: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record.bindings)) if (!RECORD_KEYS.has(key)) merged[key] = value
  Object.assign(merged, record.fields)
  const out: Array<{ key: string; value: AnyValue }> = []
  for (const [key, value] of Object.entries(merged)) {
    const item = sanitize(value)
    if (item !== undefined) out.push({ key, value: toAnyValue(item) })
  }
  const { err } = record
  if (err instanceof Error) {
    out.push(
      ...keyValues({
        "exception.type": err.name || "Error",
        "exception.message": err.message,
        ...(err.stack ? { "exception.stacktrace": err.stack } : {}),
      }),
    )
  } else if (err !== undefined) {
    const item = sanitize(err)
    if (item !== undefined) out.push({ key: "err", value: toAnyValue(item) })
  }
  return out
}

function encodeRecord(record: LogRecord) {
  const [severityNumber, severityText] = SEVERITY[record.level]
  const { traceId, spanId } = record.bindings
  const time = unixNano(record.time)
  return {
    timeUnixNano: time,
    observedTimeUnixNano: time,
    severityNumber,
    severityText,
    body: { stringValue: String(sanitize(record.msg)) },
    attributes: attributesOf(record),
    ...(typeof traceId === "string" && HEX_TRACE.test(traceId) ? { traceId } : {}),
    ...(typeof spanId === "string" && HEX_SPAN.test(spanId) ? { spanId } : {}),
  }
}

/** An `ExportLogsServiceRequest` in the OTLP JSON mapping (hex ids, enums as numbers, fixed64 as decimal strings), one scope per record `name`. */
export function encodeLogs(records: LogRecord[], resource: SpanAttributes) {
  const scopes = new Map<string, LogRecord[]>()
  for (const record of records) {
    const name = typeof record.bindings.name === "string" && record.bindings.name ? record.bindings.name : "hamur"
    const list = scopes.get(name)
    if (list) list.push(record)
    else scopes.set(name, [record])
  }
  return {
    resourceLogs: [
      {
        resource: { attributes: keyValues(resource) },
        scopeLogs: [...scopes].map(([name, list]) => ({ scope: { name }, logRecords: list.map(encodeRecord) })),
      },
    ],
  }
}

/**
 * The log sink, or `undefined` when `config` is `false` or no endpoint is known (then `log` warns). `log` must write to the
 * default sink only: the sink's own failures are never queued again.
 */
export function createOtlpLogSink(
  config: false | OtlpLogsOptions | undefined,
  env: OtlpEnv,
  log: Logger,
  { resource, detach = (fn) => fn(), timer = true }: OtlpLogsContext,
): LogSink | undefined {
  if (config === false || config === undefined) return undefined
  const endpoint = otlpEndpoint(config, env, "logs")
  if (!endpoint) {
    log.warn(
      diagnostic(
        "HAMUR_W2037",
        "server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT",
      ),
    )
    return undefined
  }
  const post = createOtlpPost(LOGS, config, endpoint, env, log)
  const batch = config.batch ?? LOG_BATCH
  /** The posts a flush awaits: the process's, its own request's on Workers. */
  const inFlightOf = perOwner(() => new Set<Promise<void>>())
  let queue: LogRecord[] = []
  let held = 0
  let timeout: ReturnType<typeof setTimeout> | undefined
  let warnedAt = -Infinity

  function warn(message: string): void {
    const now = Date.now()
    if (now - warnedAt < WARN_EVERY) return
    warnedAt = now
    log.warn(message)
  }

  function send(): Promise<void> | undefined {
    if (timeout !== undefined) clearTimeout(timeout)
    timeout = undefined
    if (!queue.length) return undefined
    const records = queue
    queue = []
    const inFlight = inFlightOf()
    const sent: Promise<void> = detach(() => post(JSON.stringify(encodeLogs(records, resource)), records.length))
      .catch((error: unknown) => warn(`logs: export failed: ${error instanceof Error ? error.message : String(error)}`))
      .then(() => {
        held -= records.length
        inFlight?.delete(sent)
      })
    inFlight?.add(sent)
    return sent
  }

  return {
    write(record) {
      if (held >= MAX_HELD) return warn(`logs: dropped log records (queue full)`)
      held++
      queue.push(record)
      if (queue.length >= batch) send()
      else if (timer && timeout === undefined) {
        timeout = detach(() => setTimeout(send, LOG_FLUSH_DELAY))
        ;(timeout as { unref?: () => void }).unref?.()
      }
    },
    async flush() {
      const started = send()
      await Promise.all(inFlightOf() ?? (started ? [started] : []))
    },
  }
}
