import { formatRecord, toJsonObject, type LogFormat } from "./format.ts"
import { createSinkSwitch, type LogSinkFactory } from "./sink.ts"
import {
  createLogger,
  isLogLevel,
  type Logger,
  type LogLevel,
  type LogRecord,
  type LogSink,
  type RootLogger,
} from "./logger.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W2007 } from "../shared/diagnostics/server/HAMUR_W2007.ts"

export { createLogger, isLogLevel, LOG_LEVELS } from "./logger.ts"
export type { Logger, LoggerOptions, LogFields, LogLevel, LogMethod, LogRecord, LogSink, RootLogger } from "./logger.ts"
export { formatJson, formatPretty, formatRecord, sanitize, toJsonObject } from "./format.ts"
export type { LogFormat } from "./format.ts"
export { defineLogSink } from "./sink.ts"
export type { LogSinkFactory, LogSinkOptions } from "./sink.ts"
export { fromWire, logLine, toWire } from "./wire.ts"
export type { WireError, WireLogRecord } from "./wire.ts"
export { createRedactor, DEFAULT_REDACT, normalizeKey, REDACTED } from "./redact.ts"
export type { Redactor } from "./redact.ts"

type Env = Record<string, string | undefined>

const LEVEL_NAMES = "trace, debug, info, warn, error, fatal or silent"

/** `HAMUR_LOG_LEVEL` and `HAMUR_LOG_FORMAT`; a value that is neither is ignored with a warning. */
export function readLogEnv(env: Env): { level?: LogLevel | "silent"; format?: LogFormat | false; warnings: string[] } {
  const warnings: string[] = []
  const out: { level?: LogLevel | "silent"; format?: LogFormat | false; warnings: string[] } = { warnings }
  const level = env.HAMUR_LOG_LEVEL?.trim().toLowerCase()
  if (level) {
    if (isLogLevel(level)) out.level = level
    else
      warnings.push(
        diagnostic(HAMUR_W2007, {
          name: "HAMUR_LOG_LEVEL",
          value: JSON.stringify(env.HAMUR_LOG_LEVEL),
          kind: "level",
          allowed: LEVEL_NAMES,
        }),
      )
  }
  const format = env.HAMUR_LOG_FORMAT?.trim().toLowerCase()
  if (format) {
    if (format === "json" || format === "pretty") out.format = format
    else if (format === "false") out.format = false
    else
      warnings.push(
        diagnostic(HAMUR_W2007, {
          name: "HAMUR_LOG_FORMAT",
          value: JSON.stringify(env.HAMUR_LOG_FORMAT),
          kind: "format",
          allowed: "json, pretty or false",
        }),
      )
  }
  return out
}

/** Never under `bun test`, whose spies compare the plain line; then `FORCE_COLOR`, a non-empty `NO_COLOR`, `TERM=dumb`, the TTY. */
export function useColor(isTTY: boolean | undefined, env: Env): boolean {
  if (env.NODE_ENV === "test") return false
  const force = env.FORCE_COLOR
  if (force !== undefined && force !== "") return force !== "0" && force !== "false"
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") return false
  if (env.TERM === "dumb") return false
  return isTTY === true
}

let consoleOnStderr = false

/** Whether `consoleToStderr` ran in this thread, so a worker it starts does the same. */
export const consoleIsOnStderr = (): boolean => consoleOnStderr

/** `console.log`, `console.info` and `console.debug` write to stderr from now on, so stdout holds only what the CLI writes there. */
export function consoleToStderr(): void {
  consoleOnStderr = true
  const write = console.error.bind(console)
  console.log = write
  console.info = write
  console.debug = write
}

const toStderr = (level: LogLevel) => level === "warn" || level === "error" || level === "fatal"

/**
 * The core's default sink: `console.log` below `warn`, `console.warn` for `warn`, `console.error` above. With
 * `objects` a JSON record goes out as its object, which Workers Logs indexes field by field.
 */
export function createConsoleSink(
  format: LogFormat,
  color: { out: boolean; err: boolean } = { out: false, err: false },
  objects = false,
): LogSink {
  return {
    write(record: LogRecord) {
      const line =
        objects && format === "json"
          ? toJsonObject(record)
          : formatRecord(record, format, toStderr(record.level) ? color.err : color.out)
      if (record.level === "warn") console.warn(line)
      else if (toStderr(record.level)) console.error(line)
      else console.log(line)
    },
  }
}

type RuntimeProcess = { env?: Env; stdout?: { isTTY?: boolean }; stderr?: { isTTY?: boolean } }
const runtimeProcess = (): RuntimeProcess | undefined => (globalThis as unknown as { process?: RuntimeProcess }).process

let root: RootLogger | undefined
const named = new Map<string, Logger>()
let defaultBuildSink: LogSink | undefined
let buildFormat: LogFormat | false = "pretty"
let cliDefaultSink: LogSink | undefined
const effectiveDefault = (): LogSink | undefined => cliDefaultSink ?? defaultBuildSink
const buildSwitch = createSinkSwitch(effectiveDefault)

function createBuildLogger(): RootLogger {
  const proc = runtimeProcess()
  const env = proc?.env ?? {}
  const { level, format, warnings } = readLogEnv(env)
  buildFormat = format ?? "pretty"
  defaultBuildSink =
    buildFormat === false
      ? undefined
      : createConsoleSink(buildFormat, {
          out: useColor(proc?.stdout?.isTTY, env),
          err: useColor(proc?.stderr?.isTTY, env),
        })
  const logger = createLogger({ level: level ?? "info", sink: buildSwitch.sink })
  for (const warning of warnings) logger.child({ name: "hamur" }).warn(warning)
  return logger
}

/**
 * The build logger of the CLI, the build, `hamur dev` and modules: pretty unless `HAMUR_LOG_FORMAT=json`,
 * level from `HAMUR_LOG_LEVEL` or `--debug`. With a name, its child bound with `name`; without one, the root, whose
 * lines have no `[name]` prefix.
 */
export function buildLogger(name?: string): Logger {
  root ??= createBuildLogger()
  if (name === undefined) return root
  let logger = named.get(name)
  if (!logger) named.set(name, (logger = root.child({ name })))
  return logger
}

/** Adds a sink to the build logger's root and returns its remover; `hamur dev` keeps these lines in the ring buffer behind `/_hamur/logs`. */
export function addBuildLogSink(sink: LogSink): () => void {
  root ??= createBuildLogger()
  return root.addSink(sink)
}

/** Sets the build logger's level and returns the previous one; `--debug` sets `debug`. */
export function setBuildLogLevel(level: LogLevel | "silent"): LogLevel | "silent" {
  root ??= createBuildLogger()
  const previous = root.level
  root.setLevel(level)
  return previous
}

/**
 * Replaces the build logger's default sink with the one `factory` makes; `undefined` puts the default back.
 * Sinks added with `addBuildLogSink` still get every record.
 */
export function setBuildLogSink(factory: LogSinkFactory | undefined): void {
  root ??= createBuildLogger()
  const defaultSink: LogSink = { write: (record) => effectiveDefault()?.write(record) }
  buildSwitch.set(
    factory?.({
      level: root.level,
      format: buildFormat,
      defaultSink: effectiveDefault() === undefined ? undefined : defaultSink,
    }),
  )
}

/**
 * The CLI's replacement of the default sink, in a slot of its own: `setBuildLogSink`, and so a module's `setLogSink`,
 * changes where records go in place of the default sink and never removes this one. `undefined` ends it.
 */
export function setBuildDefaultSink(factory: LogSinkFactory | undefined): void {
  root ??= createBuildLogger()
  cliDefaultSink = factory?.({ level: root.level, format: buildFormat, defaultSink: defaultBuildSink })
}
