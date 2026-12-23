import { isAbsolute } from "node:path"
import { shownPath } from "../build/paths.ts"
import {
  DIAGNOSTICS,
  DiagnosticError,
  diagnostic,
  diagnosticURL,
  type DiagnosticCode,
  type DiagnosticRow,
  type DiagnosticText,
} from "../shared/diagnostics/index.ts"
import { packageOf } from "../shared/diagnostics/blocks.ts"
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

type Code = DiagnosticText["code"]

const isCode = (code: string): code is DiagnosticCode => Object.hasOwn(DIAGNOSTICS, code)

const loaded = new Map<string, Promise<Readonly<Record<string, DiagnosticRow>>>>()
const packageRows = new Map<string, Readonly<Record<string, DiagnosticRow>>>()

async function readPackageRows(dir: string, rootDir: string): Promise<Readonly<Record<string, DiagnosticRow>>> {
  try {
    const table = (await import(Bun.resolveSync(`@hamur/${dir}/diagnostics`, rootDir))) as {
      DIAGNOSTICS?: Record<string, DiagnosticRow>
    }
    return table.DIAGNOSTICS ?? {}
  } catch {
    return {}
  }
}

export async function loadRows(codes: readonly string[], rootDir: string): Promise<void> {
  const dirs = new Set(codes.flatMap((code) => packageOf(code) ?? []))
  await Promise.all(
    [...dirs].map(async (dir) => {
      let rows = loaded.get(dir)
      if (!rows) loaded.set(dir, (rows = readPackageRows(dir, rootDir)))
      packageRows.set(dir, await rows)
    }),
  )
}

export function rowOf(code: string): DiagnosticRow | undefined {
  const dir = packageOf(code)
  if (dir !== undefined) return packageRows.get(dir)?.[code]
  return isCode(code) ? (DIAGNOSTICS[code] as DiagnosticRow) : undefined
}

/** A message in the form `[<at>: ]<code> <text>; see <url>`, the URL the code's own, with the source lines of a position under it. */
export function parseDiagnosticMessage(message: string): { at?: string; code: Code; text: string } | undefined {
  const match = CODED.exec(message)
  if (!match) return undefined
  const [, at, found, rest] = match
  const code = found as Code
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
function coded(code: Code, text: string, at: string | undefined, rootDir: string): Diagnostic {
  const row = rowOf(code)
  at ??= FIRST_POSITION.exec(text)?.[1]
  return {
    severity: code[6] === "W" ? "warning" : "error",
    code,
    ...(row ? { title: row.title } : {}),
    message: text,
    ...(at === undefined ? {} : located(at, rootDir)),
    ...(row ? { fix: row.fix } : {}),
    docs: diagnosticURL(code),
  }
}

export function withRow(diagnostic: Diagnostic): Diagnostic {
  if (diagnostic.code === undefined || diagnostic.docs === undefined || diagnostic.title !== undefined)
    return diagnostic
  const row = rowOf(diagnostic.code)
  if (!row) return diagnostic
  const { severity, code, message, docs, ...place } = diagnostic
  return { severity, code, title: row.title, message, ...place, fix: row.fix, docs }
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
  if (value instanceof Error) {
    const { code, path } = value as NodeJS.ErrnoException
    if (code === "ENOSPC")
      return coded("HAMUR_E0288", diagnostic("HAMUR_E0288", { reason: value.message }), path, rootDir)
    if (code === "EACCES" && typeof path === "string")
      return coded("HAMUR_E0287", diagnostic("HAMUR_E0287", { reason: value.message }), path, rootDir)
  }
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
