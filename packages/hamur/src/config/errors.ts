import { readFileSync } from "node:fs"
import { shownPath } from "../build/paths.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"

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

export { shownPath }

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

/** Undo only locator insertions that exactly explain the difference from the saved JSX line. */
export function jsxPosition(file: string, line: number, column: number, generated: string) {
  if (!generated.includes(" data-hamur-src=") || !/\.[jt]sx$/.test(file)) return
  const offset = column - 1
  let removed = 0
  const original = generated.replace(/ data-hamur-src="[^"\r\n]+:\d+:\d+"/g, (attribute, at: number) => {
    if (at < offset) removed += Math.min(attribute.length, offset - at)
    return ""
  })
  if (generated === original) return
  try {
    const content = readFileSync(file, "utf8")
    if (content.split(/\r?\n/)[line - 1] === original) return { column: column - removed, lineText: original, content }
  } catch {
    // The source may have gone away since the build.
  }
}

/** An error a plugin threw has Bun's `0:0` position, which says nothing: a message that names its own `file:line:column` or starts with the file is printed alone, else the file stands before it. */
export function formatLog(rootDir: string, log: PositionedLog): string {
  const { position } = log
  if (!position) return String(log)
  if (OWN_LOCATION.test(log.message)) return log.message
  if (position.file && position.lineText) {
    const original = jsxPosition(position.file, position.line, position.column, position.lineText)
    if (original) return formatPosition(rootDir, log.message, { ...position, ...original })
  }
  if (position.line > 0 || position.column > 0) return formatPosition(rootDir, log.message, position)
  if (!position.file) return log.message
  const shown = shownPath(rootDir, position.file)
  return [":", " ", "("].some((next) => log.message.startsWith(`${shown}${next}`))
    ? log.message
    : `${shown}: ${log.message}`
}
