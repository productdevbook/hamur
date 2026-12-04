import { formatPretty, sanitize } from "./format.ts"
import type { LogFields, LogLevel, LogRecord } from "./logger.ts"

/** A thrown value as a dev log record carries it between processes. */
export interface WireError {
  type: string
  message: string
  stack?: string
  status?: unknown
  data?: unknown
}

/** A `LogRecord` that survives JSON and IPC: values sanitized, an `Error` as `{ type, message, stack }`. */
export interface WireLogRecord {
  time: number
  level: LogLevel
  msg: string
  bindings: LogFields
  fields?: LogFields
  err?: WireError | unknown
}

const isWireError = (value: unknown): value is WireError =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as WireError).type === "string" &&
  typeof (value as WireError).message === "string"

export function toWire(record: LogRecord, stack?: string): WireLogRecord {
  const wire: WireLogRecord = {
    time: record.time,
    level: record.level,
    msg: record.msg,
    bindings: sanitize(record.bindings) as LogFields,
  }
  if (record.fields) wire.fields = sanitize(record.fields) as LogFields
  const { err } = record
  if (err instanceof Error) {
    const { status, data } = err as Error & { status?: unknown; data?: unknown }
    const error: WireError = { type: err.name || "Error", message: err.message, stack: stack ?? err.stack }
    if (status !== undefined) error.status = sanitize(status)
    if (data !== undefined) error.data = sanitize(data)
    wire.err = error
  } else if (err !== undefined) wire.err = sanitize(err)
  return wire
}

export function fromWire(wire: WireLogRecord): LogRecord {
  const record: LogRecord = { time: wire.time, level: wire.level, msg: wire.msg, bindings: wire.bindings ?? {} }
  if (wire.fields) record.fields = wire.fields
  const { err } = wire
  if (isWireError(err)) {
    const error = Object.assign(new Error(err.message), { name: err.type })
    error.stack = err.stack ?? ""
    if (err.status !== undefined) Object.assign(error, { status: err.status })
    if (err.data !== undefined) Object.assign(error, { data: err.data })
    record.err = error
  } else if (err !== undefined) record.err = err
  return record
}

const pad = (value: number, width = 2) => String(value).padStart(width, "0")

/** `HH:MM:SS.mmm <level> [<name>] <msg> <fields>` on one line, for the dev overlay. */
export function logLine(wire: WireLogRecord): string {
  const record = fromWire(wire)
  const { err } = record
  let line = formatPretty({ ...record, err: err instanceof Error ? undefined : err })
  if (err instanceof Error && err.message !== record.msg) line += ` err=${JSON.stringify(err.message)}`
  const date = new Date(record.time)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)} ${record.level} ${line.replace(/\s*\n\s*/g, " ")}`
}
