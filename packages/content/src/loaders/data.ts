import { ContentError } from "../error.ts"
import { DiagnosticError } from "hamur/kit"
import { fileRoom, readYaml } from "hamur/markdown/internal"
import { HAMUR_E5342 } from "../diagnostics/HAMUR_E5342.ts"
import { HAMUR_E5359 } from "../diagnostics/HAMUR_E5359.ts"
import { HAMUR_E5360 } from "../diagnostics/HAMUR_E5360.ts"
import { HAMUR_E5387 } from "../diagnostics/HAMUR_E5387.ts"
import { HAMUR_E5388 } from "../diagnostics/HAMUR_E5388.ts"
import { HAMUR_E5389 } from "../diagnostics/HAMUR_E5389.ts"

export interface CsvOptions {
  delimiter: string
  header: boolean
}

export const DEFAULT_CSV: CsvOptions = { delimiter: ",", header: true }

export const DATA_FORMATS = ["yml", "yaml", "json", "json5", "toml", "csv"] as const

/** `content.csv`, merged over the defaults. */
export function resolveCsv(value: unknown): CsvOptions {
  if (value === undefined) return DEFAULT_CSV
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new DiagnosticError(HAMUR_E5342, {
      field: "",
      shape: "{ delimiter?: string; header?: boolean }",
      shown: JSON.stringify(value),
    })
  const { delimiter = DEFAULT_CSV.delimiter, header = DEFAULT_CSV.header } = value as {
    delimiter?: unknown
    header?: unknown
  }
  if (
    typeof delimiter !== "string" ||
    [...delimiter].length !== 1 ||
    delimiter === '"' ||
    delimiter === "\n" ||
    delimiter === "\r"
  ) {
    throw new DiagnosticError(HAMUR_E5342, {
      field: ".delimiter",
      shape: "one character other than a quote or a line break",
      shown: JSON.stringify(delimiter),
    })
  }
  if (typeof header !== "boolean")
    throw new DiagnosticError(HAMUR_E5342, { field: ".header", shape: "a boolean", shown: JSON.stringify(header) })
  return { delimiter, header }
}

interface Row {
  line: number
  fields: string[]
}

/** RFC 4180 records with the line each starts on; a blank line is no record, CRLF, CR and LF end a record. */
function csvRows(text: string, delimiter: string, shown: string): Row[] {
  const rows: Row[] = []
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0
  let line = 1
  let column = 1
  let rowLine = 1
  let fields: string[] = []
  let field = ""
  let fresh = true
  let quoted = false
  const endRow = () => {
    if (fields.length === 0 && field === "" && !quoted) return
    fields.push(field)
    rows.push({ line: rowLine, fields })
    fields = []
  }
  while (index < text.length) {
    const char = text[index]!
    if (char === '"' && fresh) {
      const startLine = line
      const startColumn = column
      index++
      column++
      for (;;) {
        if (index >= text.length)
          throw new ContentError(HAMUR_E5387, {}, { at: `${shown}:${startLine}:${startColumn}` })
        const next = text[index]!
        if (next === '"') {
          if (text[index + 1] === '"') {
            field += '"'
            index += 2
            column += 2
            continue
          }
          index++
          column++
          break
        }
        field += next
        index++
        if (next === "\n") {
          line++
          column = 1
        } else column++
      }
      const after = text[index]
      if (after !== undefined && after !== delimiter && after !== "\r" && after !== "\n")
        throw new ContentError(HAMUR_E5388, {}, { at: `${shown}:${line}:${column}` })
      fresh = false
      quoted = true
      continue
    }
    if (char === delimiter) {
      fields.push(field)
      field = ""
      fresh = true
      quoted = false
      index++
      column++
      continue
    }
    if (char === "\r" || char === "\n") {
      endRow()
      field = ""
      fresh = true
      quoted = false
      index += char === "\r" && text[index + 1] === "\n" ? 2 : 1
      line++
      column = 1
      rowLine = line
      continue
    }
    if (char === '"') throw new ContentError(HAMUR_E5389, {}, { at: `${shown}:${line}:${column}` })
    field += char
    fresh = false
    index++
    column++
  }
  endRow()
  return rows
}

/** One object per record, keyed by the header row, or by `"0"`, `"1"`, … without one. */
export function parseCsv(text: string, options: CsvOptions, shown: string): Array<Record<string, string>> {
  const rows = csvRows(text, options.delimiter, shown)
  let names: string[] | undefined
  if (options.header) names = rows.shift()?.fields
  return rows.map(({ line, fields }) => {
    if (names && fields.length !== names.length)
      throw new ContentError(
        HAMUR_E5360,
        {
          count: fields.length,
          noun: fields.length === 1 ? "field" : "fields",
          header: names.length,
        },
        { at: `${shown}:${line}:1` },
      )
    return Object.fromEntries(fields.map((value, index) => [names ? names[index]! : String(index), value]))
  })
}

/** Bun's parsers report no position; the error is placed on the first line whose prefix of the file already fails the same way. */
function locate(parse: (text: string) => unknown, text: string, message: string): { line: number; column: number } {
  const lines = text.split("\n")
  const fails = (count: number): boolean => {
    try {
      parse(lines.slice(0, count).join("\n") + (count < lines.length ? "\n" : ""))
      return false
    } catch (error) {
      return (error as Error).message === message
    }
  }
  let low = 1
  let high = lines.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (fails(middle)) high = middle
    else low = middle + 1
  }
  const found = lines[low - 1]!.search(/\S/)
  return { line: low, column: found === -1 ? 1 : found + 1 }
}

const PARSERS: Record<string, (text: string) => unknown> = {
  yml: (text) => Bun.YAML.parse(text),
  yaml: (text) => Bun.YAML.parse(text),
  json: (text) => JSON.parse(text),
  json5: (text) => Bun.JSON5.parse(text),
  toml: (text) => Bun.TOML.parse(text),
}

/** The value of one data file; an error is `<file>:<line>:<column>: <message>`. */
export function parseDataText(text: string, extension: string, shown: string, csv: CsvOptions = DEFAULT_CSV): unknown {
  if (extension === "csv") return parseCsv(text, csv, shown)
  const parse = PARSERS[extension]!
  let read: ReturnType<typeof readYaml>
  try {
    if (extension !== "yml" && extension !== "yaml") return parse(text)
    read = readYaml(text, parse, fileRoom())
  } catch (error) {
    const message = (error as Error).message
    const { line, column } = locate(parse, text, message)
    throw new ContentError(HAMUR_E5359, { cause: message }, { at: `${shown}:${line}:${column}` })
  }
  if (read.flaw === undefined) return read.value
  throw new ContentError(HAMUR_E5359, { cause: `it has ${read.flaw}` }, { at: `${shown}:${read.line ?? 1}:1` })
}
