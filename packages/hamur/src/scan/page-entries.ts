import { diagnostic } from "../shared/diagnostics/index.ts"
import { readsEntries, withoutEntries } from "./entries-export.ts"
import { exportScanner, literalStart, transpiledScripts } from "./page-meta.ts"
import {
  blocksOf,
  expression,
  expressionEnd,
  importsOf,
  IN_PLACE,
  lineOf,
  nameAt,
  place,
  reExportsOf,
  SFC,
  skip,
  valueAt,
} from "./page-reads.ts"
import { SCRIPT_FILE, ScanError } from "./pages.ts"

/** The `entries` of a page: the list itself, or the import that gives its handler. */
export type ScannedEntries = {
  /** `<file>:<line>`, or the file alone when the line was not found. */
  at: string
} & (
  { list: unknown[]; fn?: undefined } | { list?: undefined; fn: string; from: { specifier: string; imported: string } }
)

const LIST_FIX = "Move the list to server/ and write: export const entries = listPostParams"
const EXPORT = /\bexport\s+(?:[a-z]+\s+)+entries\b|\bexport\s*\{[^}]*?\bentries\b/
const EXPORTED_FUNCTION = /^export\s+(?:async\s+)?function\s*\*?\s*entries(?![\w$])/m

/** The error of an `entries` that is neither a literal array nor a handler of `#server`. */
export const entriesFormError = (at: string, found: string): ScanError =>
  entriesError(at, `must be a literal array or a handler imported from "#server"; it is ${found}`, LIST_FIX)

export const entriesError = (at: string, found: string, fix: string): ScanError =>
  new ScanError("HAMUR_E1506", diagnostic("HAMUR_E1506", { file: at, found, fix }))

/** The `export const entries = …` of a page file, without running it; `undefined` when it exports none. What the build cannot read is a `ScanError`. */
export function pageEntriesOf(file: string, source: string, shown: string): ScannedEntries | undefined {
  if (!SCRIPT_FILE.test(file) && !SFC.test(file)) return undefined
  if (!/\bentries\b/.test(source)) return undefined
  const blocks = blocksOf(file, source)
  for (const { names, specifier, line } of reExportsOf(source, blocks))
    if (names?.includes("entries"))
      throw entriesFormError(place(shown, line), `re-exported from ${JSON.stringify(specifier)}`)
  const line = blocks.flatMap(({ start, masked }) => {
    const found = EXPORT.exec(masked)
    return found ? [lineOf(source, start + found.index)] : []
  })[0]
  const at = place(shown, line)
  const scripts = [...transpiledScripts(file, source, shown)]
  for (const code of scripts) {
    const start = literalStart(code, "entries")
    if (start !== undefined) {
      const found = valueOf(code, skip(code, start), at, importsOf(blocks))
      if (scripts.some((other) => (other === code ? withoutEntries(code, "js")?.read : readsEntries(other, "js"))))
        throw entriesError(
          at,
          "is read by other code of the page, and the build keeps the list from the browser",
          "Give what the page shows a name of its own",
        )
      return { at, ...found }
    }
    if (exportScanner.scan(code).exports.includes("entries"))
      throw entriesFormError(
        at,
        EXPORTED_FUNCTION.test(code) ? "a function written in the page" : "not written as export const entries = …",
      )
  }
  return undefined
}

function valueOf(
  code: string,
  at: number,
  shown: string,
  imports: ReturnType<typeof importsOf>,
): { list: unknown[] } | { fn: string; from: { specifier: string; imported: string } } {
  const end = expressionEnd(code, at)
  if (code[at] === "[") {
    const list = valueAt(`${code.slice(at, end)})`, 0, [], new Map(), { params: [], search: false })
    if (list.held !== undefined)
      throw entriesFormError(shown, `a list that holds ${expression(code.slice(at, end), list.held)}`)
    return { list: list.value as unknown[] }
  }
  const text = expression(code, at)
  if (IN_PLACE.test(text)) throw entriesFormError(shown, "a function written in the page")
  const name = nameAt(code, at)
  if (!name || skip(code, name.end) !== end) throw entriesFormError(shown, text)
  const from = imports.get(name.value)
  if (!from) throw entriesFormError(shown, `${name.value}, which the page does not import`)
  if (from.namespace) throw entriesFormError(shown, `everything ${JSON.stringify(from.specifier)} exports`)
  return { fn: name.value, from: { specifier: from.specifier, imported: from.imported } }
}
