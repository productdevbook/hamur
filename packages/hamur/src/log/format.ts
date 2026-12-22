import type { LogFields, LogLevel, LogRecord } from "./logger.ts"

export type LogFormat = "json" | "pretty"

/** Objects nested deeper are written as `"[depth]"`. */
export const MAX_DEPTH = 6
const MAX_STRING = 8192
const RESERVED: Record<string, string> = { time: "_time", level: "_level", msg: "_msg" }
const LEADING = ["name", "reqId", "traceId", "spanId"]

const cut = (value: string): string =>
  value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[+${value.length - MAX_STRING}]` : value

function serializeError(
  error: Error,
  depth: number,
  ancestors: Set<object>,
  withCause: boolean,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    type: error.name || error.constructor?.name || "Error",
    message: cut(error.message),
  }
  if (error.stack !== undefined) out.stack = cut(error.stack)
  const { status, data } = error as Error & { status?: unknown; data?: unknown }
  if (status !== undefined) out.status = sanitize(status, depth + 1, ancestors)
  if (data !== undefined) out.data = sanitize(data, depth + 1, ancestors)
  if (withCause && error.cause !== undefined) {
    out.cause =
      error.cause instanceof Error
        ? serializeError(error.cause, depth + 1, ancestors, false)
        : sanitize(error.cause, depth + 1, ancestors)
  }
  return out
}

/** A JSON-safe copy of a log value; `undefined` means the value is left out. */
export function sanitize(value: unknown, depth = 1, ancestors: Set<object> = new Set()): unknown {
  switch (typeof value) {
    case "string":
      return cut(value)
    case "number":
    case "boolean":
      return value
    case "bigint":
      return value.toString()
    case "function":
    case "symbol":
    case "undefined":
      return undefined
  }
  if (value === null) return null
  const object = value as object
  if (object instanceof Date) return Number.isNaN(object.getTime()) ? null : object.toISOString()
  if (ancestors.has(object)) return "[circular]"
  if (depth > MAX_DEPTH) return "[depth]"
  ancestors.add(object)
  try {
    if (object instanceof Error) return serializeError(object, depth, ancestors, true)
    if (Array.isArray(object)) return object.map((item) => sanitize(item, depth + 1, ancestors) ?? null)
    const toJSON = (object as { toJSON?: unknown }).toJSON
    if (typeof toJSON === "function") return sanitize(toJSON.call(object), depth, ancestors)
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(object)) {
      const item = sanitize((object as Record<string, unknown>)[key], depth + 1, ancestors)
      if (item !== undefined) out[key] = item
    }
    return out
  } finally {
    ancestors.delete(object)
  }
}

function put(out: Record<string, unknown>, key: string, value: unknown): void {
  const item = sanitize(value)
  if (item !== undefined) out[RESERVED[key] ?? key] = item
}

/** The record as the object a JSON line holds, keys in their fixed order. */
export function toJsonObject(record: LogRecord): Record<string, unknown> {
  const out: Record<string, unknown> = {
    time: new Date(record.time).toISOString(),
    level: record.level,
    msg: cut(record.msg),
  }
  const { bindings } = record
  for (const key of LEADING) if (bindings[key] !== undefined) put(out, key, bindings[key])
  for (const key of Object.keys(bindings)) if (!LEADING.includes(key)) put(out, key, bindings[key])
  if (record.fields) for (const key of Object.keys(record.fields)) put(out, key, record.fields[key])
  if (record.err !== undefined) put(out, "err", record.err)
  return out
}

export function formatJson(record: LogRecord): string {
  return JSON.stringify(toJsonObject(record))
}

const COLORS: Partial<Record<LogLevel, [string, string]>> = {
  trace: ["\x1b[2m", "\x1b[22m"],
  debug: ["\x1b[2m", "\x1b[22m"],
  warn: ["\x1b[33m", "\x1b[39m"],
  error: ["\x1b[31m", "\x1b[39m"],
  fatal: ["\x1b[31m", "\x1b[39m"],
}

function prettyValue(value: unknown): string | undefined {
  if (typeof value === "string") return value && !/[\s=]/.test(value) ? cut(value) : JSON.stringify(cut(value))
  const item = sanitize(value)
  return item === undefined ? undefined : JSON.stringify(item)
}

function stackBody(error: Error): string | undefined {
  const stack = error.stack
  if (!stack) return undefined
  const head = `${String(error)}\n`
  return stack.startsWith(head) ? stack.slice(head.length) : stack
}

function prettyFields(fields: LogFields): string {
  let out = ""
  for (const key of Object.keys(fields)) {
    const value = prettyValue(fields[key])
    if (value !== undefined) out += ` ${key}=${value}`
  }
  return out
}

/** `[<name>] <msg>` with ` key=value` per field and the error's stack on the next lines. */
export function formatPretty(record: LogRecord, color = false): string {
  const name = record.bindings.name
  let line = name === undefined ? record.msg : `[${String(name)}] ${record.msg}`
  if (record.fields) line += prettyFields(record.fields)
  const { err } = record
  if (err instanceof Error) {
    const body = stackBody(err)
    if (body) line += `\n${body}`
    else if (err.message !== record.msg) line += `\n${String(err)}`
  } else if (err !== undefined) {
    const value = prettyValue(err)
    if (value !== undefined && value !== JSON.stringify(record.msg) && value !== record.msg) line += ` err=${value}`
  }
  const colors = color ? COLORS[record.level] : undefined
  return colors ? `${colors[0]}${line}${colors[1]}` : line
}

export function formatRecord(record: LogRecord, format: LogFormat, color = false): string {
  return format === "json" ? formatJson(record) : formatPretty(record, color)
}
