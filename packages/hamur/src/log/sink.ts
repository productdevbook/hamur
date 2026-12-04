import type { LogFormat } from "./format.ts"
import type { LogLevel, LogRecord, LogSink } from "./logger.ts"

export interface LogSinkOptions {
  level: LogLevel | "silent"
  format: LogFormat | false
  /** The sink the logger would have installed; `undefined` with `logFormat: false`. */
  defaultSink: LogSink | undefined
}

export type LogSinkFactory = (options: LogSinkOptions) => LogSink

/** The default export of the file `setLogSink(src)` names. */
export function defineLogSink(factory: LogSinkFactory): LogSinkFactory {
  return factory
}

const MAX_ERRORS = 3

export interface SinkSwitch {
  sink: LogSink
  /** Installs the custom sink, or `undefined` to go back to the default one. */
  set(custom: LogSink | undefined): void
}

/** The one sink a logger holds as its default: it routes to the custom sink and drops it alone at its third throw, so the default sink takes over. */
export function createSinkSwitch(getDefault: () => LogSink | undefined): SinkSwitch {
  let custom: LogSink | undefined
  let errors = 0
  return {
    set(next) {
      custom = next
      errors = 0
    },
    sink: {
      write(record) {
        if (!custom) return getDefault()?.write(record)
        try {
          custom.write(record)
        } catch (error) {
          if (++errors < MAX_ERRORS) return
          custom = undefined
          const message = error instanceof Error ? error.message : String(error)
          const notice: LogRecord = {
            time: Date.now(),
            level: "warn",
            msg: `A log sink threw ${MAX_ERRORS} times and was removed: ${message}`,
            bindings: { name: "hamur" },
          }
          getDefault()?.write(notice)
        }
      },
      async flush() {
        await custom?.flush?.()
      },
    },
  }
}
