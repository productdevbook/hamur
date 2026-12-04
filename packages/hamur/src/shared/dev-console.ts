export const CONSOLE_METHODS = ["log", "info", "debug", "warn", "error"] as const
export type ConsoleMethod = (typeof CONSOLE_METHODS)[number]
/** `devServer.console`. */
export type ConsoleMode = boolean | "warn" | "error"

/** The runner drops a console message over this many bytes; a page cuts its `text` at `CONSOLE_TEXT_MAX` and its `stack` at `CONSOLE_STACK_MAX`. */
export const CONSOLE_MAX_BYTES = 64 * 1024
export const CONSOLE_TEXT_MAX = 10_000
export const CONSOLE_STACK_MAX = 8_000

const FROM_WARN = new Set<string>(["warn", "error"])

/** Whether `mode` forwards the console method `method`. */
export function consoleForwards(mode: ConsoleMode, method: string): boolean {
  if (mode === true) return (CONSOLE_METHODS as readonly string[]).includes(method)
  if (mode === "warn") return FROM_WARN.has(method)
  return mode === "error" && method === "error"
}
