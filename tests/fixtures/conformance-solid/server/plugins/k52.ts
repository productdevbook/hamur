import { definePlugin, type LogRecord, type ReadonlySpan } from "hamur/server"

export const pluginK52 = definePlugin((server) => {
  const store = globalThis as { __k52Logs?: LogRecord[]; __k53Spans?: ReadonlySpan[] }
  const logs: LogRecord[] = (store.__k52Logs = [])
  const spans: ReadonlySpan[] = (store.__k53Spans = [])
  const errors: unknown[] = ((globalThis as { __c611Errors?: unknown[] }).__c611Errors = [])
  server.hooks.hook(
    "error",
    (error, _event, context) =>
      void errors.push({
        message: error instanceof Error ? error.message : String(error),
        handled: context.handled,
        phase: context.phase,
      }),
  )
  server.addLogSink({ write: (record) => void logs.push(record) })
  server.addSpanExporter({ export: async (batch) => void spans.push(...batch) })
})
