import { createRedactor, type Redactor } from "./redact.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2603 } from "../shared/diagnostics/server/HAMUR_E2603.ts"

export const LOG_LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 } as const

export type LogLevel = keyof typeof LOG_LEVELS
export type LogFields = Record<string, unknown>

export interface LogMethod {
  (msg: string, fields?: LogFields): void
  (error: unknown, msg?: string, fields?: LogFields): void
}

export interface Logger {
  readonly level: LogLevel | "silent"
  trace: LogMethod
  debug: LogMethod
  info: LogMethod
  warn: LogMethod
  error: LogMethod
  fatal: LogMethod
  child(bindings: LogFields): Logger
  enabled(level: LogLevel): boolean
}

export interface LogRecord {
  time: number
  level: LogLevel
  msg: string
  bindings: LogFields
  fields?: LogFields
  err?: unknown
}

export interface LogSink {
  write(record: LogRecord): void
  flush?(): Promise<void>
}

/** The logger at the top of a tree: its level, sinks and redact list are shared by every child. */
export interface RootLogger extends Logger {
  setLevel(level: LogLevel | "silent"): void
  /** Adds a sink and returns its remover. */
  addSink(sink: LogSink): () => void
  flush(): Promise<void>
}

export interface LoggerOptions {
  level?: LogLevel | "silent"
  /** The default sink: it also gets the line that says another sink was removed. */
  sink?: LogSink | false
  /** Names added to the built-in redact list. */
  redact?: readonly string[]
  bindings?: LogFields
}

const SILENT = 70
const MAX_SINK_ERRORS = 3
const EMPTY: LogFields = Object.freeze({}) as LogFields

export const isLogLevel = (value: unknown): value is LogLevel | "silent" =>
  value === "silent" || (typeof value === "string" && Object.hasOwn(LOG_LEVELS, value))

const rankOf = (level: LogLevel | "silent") => (level === "silent" ? SILENT : LOG_LEVELS[level])

interface SinkEntry {
  sink: LogSink
  errors: number
}

interface Root {
  level: LogLevel | "silent"
  rank: number
  sinks: SinkEntry[]
  fallback: SinkEntry | undefined
  redactor: Redactor
}

function messageOf(value: unknown): string {
  if (value instanceof Error) return value.message
  if (value !== null && typeof value === "object" && typeof (value as { message?: unknown }).message === "string")
    return (value as { message: string }).message
  return String(value)
}

function emit(root: Root, record: LogRecord): void {
  for (const entry of root.sinks) {
    try {
      entry.sink.write(record)
    } catch (error) {
      if (++entry.errors < MAX_SINK_ERRORS) continue
      root.sinks = root.sinks.filter((other) => other !== entry)
      const notice: LogRecord = {
        time: Date.now(),
        level: "warn",
        msg: `A log sink threw ${MAX_SINK_ERRORS} times and was removed: ${messageOf(error)}`,
        bindings: { name: "hamur" },
      }
      const target =
        root.fallback && root.fallback !== entry && root.sinks.includes(root.fallback) ? [root.fallback] : root.sinks
      for (const other of target) {
        try {
          other.sink.write(notice)
        } catch {}
      }
    }
  }
}

class TreeLogger implements Logger {
  readonly #root: Root
  readonly #bindings: LogFields

  constructor(root: Root, bindings: LogFields) {
    this.#root = root
    this.#bindings = bindings
  }

  get level(): LogLevel | "silent" {
    return this.#root.level
  }

  enabled(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= this.#root.rank
  }

  child(bindings: LogFields): Logger {
    return new TreeLogger(this.#root, this.#root.redactor.fields({ ...this.#bindings, ...bindings }))
  }

  trace(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 10) return
    this.#write("trace", first, second, third)
  }

  debug(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 20) return
    this.#write("debug", first, second, third)
  }

  info(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 30) return
    this.#write("info", first, second, third)
  }

  warn(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 40) return
    this.#write("warn", first, second, third)
  }

  error(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 50) return
    this.#write("error", first, second, third)
  }

  fatal(first: unknown, second?: unknown, third?: LogFields): void {
    if (this.#root.rank > 60) return
    this.#write("fatal", first, second, third)
  }

  #write(level: LogLevel, first: unknown, second: unknown, third: LogFields | undefined): void {
    const root = this.#root
    if (!root.sinks.length) return
    const record: LogRecord = { time: Date.now(), level, msg: "", bindings: this.#bindings }
    let fields: unknown
    if (typeof first === "string") {
      record.msg = first
      fields = second
    } else {
      record.msg = typeof second === "string" ? second : messageOf(first)
      record.err = root.redactor.error(first)
      fields = third
    }
    if (fields !== null && typeof fields === "object") record.fields = root.redactor.fields(fields as LogFields)
    emit(root, record)
  }
}

class TreeRoot extends TreeLogger implements RootLogger {
  readonly #root: Root

  constructor(root: Root, bindings: LogFields) {
    super(root, bindings)
    this.#root = root
  }

  setLevel(level: LogLevel | "silent"): void {
    if (!isLogLevel(level)) throw new DiagnosticError(HAMUR_E2603, { level: JSON.stringify(level) })
    this.#root.level = level
    this.#root.rank = rankOf(level)
  }

  addSink(sink: LogSink): () => void {
    const entry: SinkEntry = { sink, errors: 0 }
    this.#root.sinks = [...this.#root.sinks, entry]
    return () => {
      this.#root.sinks = this.#root.sinks.filter((other) => other !== entry)
    }
  }

  async flush(): Promise<void> {
    await Promise.all(this.#root.sinks.map((entry) => entry.sink.flush?.().catch(() => {})))
  }
}

export function createLogger(options: LoggerOptions = {}): RootLogger {
  const level = options.level ?? "info"
  if (!isLogLevel(level)) throw new DiagnosticError(HAMUR_E2603, { level: JSON.stringify(level) })
  const fallback = options.sink ? { sink: options.sink, errors: 0 } : undefined
  const redactor = createRedactor(options.redact)
  const root: Root = { level, rank: rankOf(level), sinks: fallback ? [fallback] : [], fallback, redactor }
  return new TreeRoot(root, options.bindings ? redactor.fields({ ...options.bindings }) : EMPTY)
}
