import { isAbsolute, relative } from "node:path"
import { DiagnosticError } from "../shared/diagnostics.ts"

/** A problem in the user's config or root directory; the CLI prints its message without a stack. */
export class ConfigError extends DiagnosticError {
  override name = "ConfigError"
}

export interface LogPosition {
  file?: string
  line: number
  column: number
  lineText?: string
}

export function shownPath(rootDir: string, file: string): string {
  const path = relative(rootDir, file)
  return path === "" || path.startsWith("..") || isAbsolute(path) ? file : path.split("\\").join("/")
}

/** `file:line:column: message`, then the source line and a caret under the column. */
export function formatPosition(rootDir: string, message: string, position: LogPosition): string {
  const place = position.file
    ? `${shownPath(rootDir, position.file)}:${position.line}:${position.column}`
    : `${position.line}:${position.column}`
  const head = `${place}: ${message}`
  if (!position.lineText) return head
  const gutter = String(position.line)
  const pad = [...position.lineText.slice(0, Math.max(0, position.column - 1))]
    .map((char) => (char === "\t" ? "\t" : " "))
    .join("")
  return [head, `  ${gutter} | ${position.lineText}`, `  ${" ".repeat(gutter.length)} | ${pad}^`].join("\n")
}

interface PositionedLog {
  message: string
  position?: LogPosition | null
}

const OWN_LOCATION = /^[^\s:][^\n]*?:\d+:\d+: /

/** An error a plugin threw has Bun's `0:0` position, which says nothing: a message that names its own `file:line:column` is printed alone, else the file stands alone. */
export function formatLog(rootDir: string, log: PositionedLog): string {
  const { position } = log
  if (!position) return String(log)
  if (OWN_LOCATION.test(log.message)) return log.message
  if (position.line > 0 || position.column > 0) return formatPosition(rootDir, log.message, position)
  return position.file ? `${shownPath(rootDir, position.file)}: ${log.message}` : log.message
}
