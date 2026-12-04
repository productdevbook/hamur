import type { DevProcessInfo } from "hamur/kit"

export const LOG_LEVELS = ["trace", "debug", "info", "warn", "error", "fatal"] as const
export type LogLevelName = (typeof LOG_LEVELS)[number]

/** A record of `/_hamur/logs` as the runner writes it. */
export interface LogEntry {
  time: number
  level: LogLevelName
  msg: string
  bindings: Record<string, unknown>
  fields?: Record<string, unknown>
  err?: unknown
}

/** The tab keeps this many log records and process lines, as the runner does. */
export const KEPT = 1000

export interface LogFilter {
  levels: ReadonlySet<LogLevelName>
  /** Kept when it is empty; else only the records of that request. */
  reqId: string
}

/** One `data:` payload of the stream; `undefined` for anything that is not a record. */
export function parseLogEvent(data: string): LogEntry | undefined {
  let record: unknown
  try {
    record = JSON.parse(data)
  } catch {
    return undefined
  }
  if (record === null || typeof record !== "object") return undefined
  const { time, level, msg, bindings } = record as Record<string, unknown>
  if (typeof time !== "number" || typeof msg !== "string" || !LOG_LEVELS.includes(level as LogLevelName))
    return undefined
  return {
    ...(record as LogEntry),
    bindings: bindings !== null && typeof bindings === "object" ? (bindings as Record<string, unknown>) : {},
  }
}

export const requestIdOf = (record: LogEntry): string | undefined =>
  typeof record.bindings.reqId === "string" ? record.bindings.reqId : undefined

export function filterLogs(records: readonly LogEntry[], filter: LogFilter): LogEntry[] {
  const reqId = filter.reqId.trim()
  return records.filter((record) => filter.levels.has(record.level) && (reqId === "" || requestIdOf(record) === reqId))
}

const pad = (value: number, width = 2) => String(value).padStart(width, "0")

const valueText = (value: unknown): string =>
  typeof value === "string" ? value : (JSON.stringify(value) ?? String(value))

/** `HH:MM:SS.mmm [name] msg key=value`, the level shown apart. */
export function logText(record: LogEntry): string {
  const date = new Date(record.time)
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
  const name = typeof record.bindings.name === "string" ? `[${record.bindings.name}] ` : ""
  const fields = Object.entries(record.fields ?? {})
    .map(([key, value]) => ` ${key}=${valueText(value)}`)
    .join("")
  const err = record.err as { message?: unknown } | undefined
  const error = err && typeof err.message === "string" ? ` ${err.message}` : ""
  return `${time} ${name}${record.msg}${fields}${error}`
}

/** Adds `record` and drops the oldest past `KEPT`. */
export function keep<T>(list: T[], item: T): T[] {
  list.push(item)
  if (list.length > KEPT) list.splice(0, list.length - KEPT)
  return list
}

/** The `devtools:process` push. */
export interface ProcessEvent {
  name: string
  line?: string
  stderr?: true
  status?: DevProcessInfo["status"]
  code?: number
}

/** A process as the tab holds it: its lines with the stream each came from. */
export interface ProcessView {
  name: string
  module: string
  command: string
  args: string[]
  status: DevProcessInfo["status"]
  code?: number
  lines: Array<{ text: string; stderr: boolean }>
}

export function processView(info: DevProcessInfo): ProcessView {
  const stderr = new Set(info.stderr)
  return {
    name: info.name,
    module: info.module,
    command: info.command,
    args: info.args,
    status: info.status,
    ...(info.code === undefined ? {} : { code: info.code }),
    lines: info.lines.map((text, index) => ({ text, stderr: stderr.has(index) })),
  }
}

/** Applies a push to the process it names; `false` when the tab does not know that name. */
export function applyProcessEvent(views: Map<string, ProcessView>, event: ProcessEvent): boolean {
  const view = views.get(event.name)
  if (!view) return false
  if (typeof event.line === "string") keep(view.lines, { text: event.line, stderr: event.stderr === true })
  if (event.status) {
    view.status = event.status
    if (event.code === undefined) delete view.code
    else view.code = event.code
  }
  return true
}

/** The words next to a process's status dot. */
export function statusText(view: Pick<ProcessView, "status" | "code">): string {
  if (view.status === "running") return "running"
  if (view.status === "failed") return "could not start"
  return view.code === undefined ? "not running" : `exited with code ${view.code}`
}
