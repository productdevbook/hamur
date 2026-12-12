import { isAbsolute } from "node:path"
import { shownPath } from "../build/paths.ts"
import {
  DIAGNOSTICS,
  DiagnosticError,
  diagnosticURL,
  type DiagnosticCode,
  type DiagnosticRow,
} from "../shared/diagnostics/index.ts"
import type { LogRecord } from "../log/index.ts"

export interface Diagnostic {
  severity: "error" | "warning"
  /** A Hamur code, or the outside tool's own (`TS2322`, `NG8001`). */
  code?: string
  /** The `DIAGNOSTICS` row's title; Hamur codes only. */
  title?: string
  /** No code, no location, no `; see <url>`; may hold line breaks. */
  message: string
  /** Relative to the app's root, `/` separators. */
  file?: string
  line?: number
  column?: number
  /** The row's `fix`, inline Markdown. */
  fix?: string
  /** Hamur codes only. */
  docs?: string
  /** Who reported it when it is not Hamur: the checker (`tsc`) or the logger's name (`seo`). */
  source?: string
  /** With `--debug` only. */
  stack?: string
}

const CODED = /^(?:(.+?): )?(HAMUR_[EW]\d{4}) ([\s\S]*)$/
const POSITIONED = /^([^\s:][^\n]*?):(\d+):(\d+): ([\s\S]*)$/
const FIRST_POSITION = /^([^\s:][^\n]*?:\d+:\d+): /m
const LOCATION = /^(.*?)(?::(\d+)(?::(\d+))?)?$/

const isCode = (code: string): code is DiagnosticCode => Object.hasOwn(DIAGNOSTICS, code)

export const rowOf = (code: string): DiagnosticRow | undefined =>
  isCode(code) ? (DIAGNOSTICS[code] as DiagnosticRow) : undefined

/** A message in the form `[<at>: ]<code> <text>; see <url>`, the URL the code's own, with the source lines of a position under it. */
export function parseDiagnosticMessage(
  message: string,
): { at?: string; code: DiagnosticCode; text: string } | undefined {
  const match = CODED.exec(message)
  if (!match) return undefined
  const [, at, code, rest] = match
  if (!isCode(code!)) return undefined
  const marker = `; see ${diagnosticURL(code)}`
  let end = rest!.indexOf(marker)
  while (end !== -1 && !(rest!.length === end + marker.length || rest![end + marker.length] === "\n"))
    end = rest!.indexOf(marker, end + 1)
  if (end === -1) return undefined
  const text = rest!.slice(0, end)
  return at === undefined ? { code, text } : { at, code, text }
}

function located(at: string, rootDir: string): Pick<Diagnostic, "file" | "line" | "column"> {
  const [, path = at, line, column] = LOCATION.exec(at) ?? []
  const file = isAbsolute(path) ? shownPath(rootDir, path) : path.split("\\").join("/")
  return {
    file,
    ...(line === undefined ? {} : { line: Number(line) }),
    ...(column === undefined ? {} : { column: Number(column) }),
  }
}

/** Without a location of its own, the first `file:line:column: ` line of the text is the place. */
function coded(code: DiagnosticCode, text: string, at: string | undefined, rootDir: string): Diagnostic {
  const row = rowOf(code)!
  at ??= FIRST_POSITION.exec(text)?.[1]
  return {
    severity: code[6] === "W" ? "warning" : "error",
    code,
    title: row.title,
    message: text,
    ...(at === undefined ? {} : located(at, rootDir)),
    fix: row.fix,
    docs: diagnosticURL(code),
  }
}

/** A diagnostic of a row's code for a command that finds the problem itself; `at` is a file, with `:line:column` when it has them. */
export const codedDiagnostic = (code: DiagnosticCode, message: string, at: string | undefined, rootDir: string) =>
  coded(code, message, at, rootDir)

function fromMessage(message: string, rootDir: string): Diagnostic {
  const parsed = parseDiagnosticMessage(message)
  if (parsed) return coded(parsed.code, parsed.text, parsed.at, rootDir)
  const positioned = POSITIONED.exec(message)
  if (positioned) {
    const [, file, line, column, text] = positioned
    return { severity: "error", message: text!, ...located(`${file}:${line}:${column}`, rootDir) }
  }
  return { severity: "error", message }
}

/** A thrown value as one diagnostic: an error, its row's title, fix and page when it has a code. */
export function toDiagnostic(value: unknown, rootDir: string): Diagnostic {
  const found =
    value instanceof DiagnosticError
      ? coded(value.code, value.text, value.at, rootDir)
      : fromMessage(value instanceof Error ? value.message : String(value), rootDir)
  return { ...found, severity: "error" }
}

/** A build logger record of `warn` and up: a warning for `warn`; a record without a code names the logger as its source. */
export function recordDiagnostic(record: LogRecord, rootDir: string): Diagnostic {
  const found = fromMessage(record.msg, rootDir)
  const severity = record.level === "warn" ? "warning" : "error"
  const name = record.bindings.name
  if (found.code !== undefined) return { ...found, severity }
  return { severity, message: record.msg, ...(typeof name === "string" ? { source: name } : {}) }
}

/** Two diagnostics that say the same thing at the same place. */
export const sameDiagnostic = (a: Diagnostic, b: Diagnostic): boolean =>
  a.severity === b.severity &&
  a.code === b.code &&
  a.message === b.message &&
  a.file === b.file &&
  a.line === b.line &&
  a.column === b.column
