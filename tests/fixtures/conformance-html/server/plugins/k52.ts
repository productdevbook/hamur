import { definePlugin, type LogRecord, type ReadonlySpan } from "hamur/server"

export const pluginK52 = definePlugin((server) => {
  const store = globalThis as { __k52Logs?: LogRecord[]; __k53Spans?: ReadonlySpan[] }
  const logs: LogRecord[] = (store.__k52Logs = [])
  const spans: ReadonlySpan[] = (store.__k53Spans = [])
  server.addLogSink({ write: (record) => void logs.push(record) })
  server.addSpanExporter({ export: async (batch) => void spans.push(...batch) })
})
