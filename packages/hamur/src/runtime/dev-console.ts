import { logLine, type WireLogRecord } from "../log/wire.ts"
import {
  CONSOLE_METHODS,
  CONSOLE_STACK_MAX,
  CONSOLE_TEXT_MAX,
  consoleForwards,
  type ConsoleMethod,
  type ConsoleMode,
} from "../shared/dev-console.ts"
import { REQUEST_ID_META, serverRecords } from "./overlay.ts"

const QUEUED = 100
let muted = 0

function show(value: unknown): string {
  if (typeof value === "string") return value
  if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

/** The stack without this wrapper's own frame, the first line that holds a position (V8 starts with a header line, JavaScriptCore does not). */
function withoutOwnFrame(stack: string): string {
  const lines = stack.split("\n")
  const first = lines.findIndex((line) => /:\d+:\d+/.test(line))
  if (first !== -1) lines.splice(first, 1)
  return lines.join("\n")
}

/** Runs `fn` with the wrapped console methods not forwarding, so a line the terminal gets another way (the `[ssr]` group, a hydration report) prints there once. */
export function unforwarded(fn: () => void): void {
  muted++
  try {
    fn()
  } finally {
    muted--
  }
}

/**
 * Dev only: wraps the console methods `mode` forwards; the browser still prints as before. `send` returns
 * false while the socket is not open, and up to `QUEUED` records wait for `flush`.
 */
export function installConsole(mode: ConsoleMode, send: (text: string) => boolean): { flush(): void } {
  const queue: string[] = []
  const flush = () => {
    while (queue.length && send(queue[0]!)) queue.shift()
  }
  const target = console as unknown as Record<ConsoleMethod, (...args: unknown[]) => void>
  for (const method of CONSOLE_METHODS) {
    if (!consoleForwards(mode, method)) continue
    const original = target[method]
    target[method] = function (this: unknown, ...args: unknown[]) {
      original.apply(console, args)
      if (muted || (typeof args[0] === "string" && args[0].startsWith("[Bun] "))) return
      try {
        const text = args.map(show).join(" ").slice(0, CONSOLE_TEXT_MAX)
        const stack = withoutOwnFrame(new Error().stack ?? "").slice(0, CONSOLE_STACK_MAX)
        const message = JSON.stringify({ type: "console", level: method, text, stack })
        flush()
        if (queue.length === 0 && send(message)) return
        queue.push(message)
        if (queue.length > QUEUED) queue.shift()
      } catch {}
    }
  }
  return { flush }
}

const CONSOLE_OF: Record<string, ConsoleMethod> = {
  trace: "debug",
  debug: "debug",
  info: "info",
  warn: "warn",
  error: "error",
  fatal: "error",
}

/** Dev only: prints the server log of this document as one `[ssr]` group, after `app:ssrLogs` got the records; nothing when the runner refuses them or the request logged nothing. */
export async function printSsrLogs(hooks?: {
  callHook(name: "app:ssrLogs", records: WireLogRecord[]): unknown
}): Promise<void> {
  const id = document.querySelector(`meta[name="${REQUEST_ID_META}"]`)?.getAttribute("content")
  if (!id) return
  let records: WireLogRecord[] | undefined
  try {
    records = await serverRecords(id)
  } catch {
    return
  }
  if (!records?.length) return
  try {
    await hooks?.callHook("app:ssrLogs", records)
  } catch (error) {
    console.error("[hamur] app:ssrLogs hook failed:", error instanceof Error ? error.message : String(error))
  }
  unforwarded(() => {
    console.groupCollapsed(
      `[ssr] ${records.length} log ${records.length === 1 ? "line" : "lines"} for ${location.pathname}`,
    )
    for (const record of records) console[CONSOLE_OF[record.level] ?? "info"](logLine(record))
    console.groupEnd()
  })
}
