import { diagnostic } from "../shared/diagnostics/index.ts"
import { mask, scriptBlocks } from "../build/source-scan.ts"
import { exportsEntries, readsEntries, withoutEntries } from "./entries-export.ts"
import { isMdxPage, mdxScript } from "./markdown-pages.ts"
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

/** The error of a page that reads its own `entries`. */
export const entriesReadError = (at: string): ScanError =>
  entriesError(
    at,
    "is read by other code of the page, and the build keeps the list from the browser",
    "Give what the page shows a name of its own",
  )

const MODULE_SCRIPT = /\s(?:module(?=[\s=>])|context\s*=\s*["']?module(?=["'\s>]))/
const SETUP_SCRIPT = /\ssetup(?=[\s=>])/

/**
 * Refuses `entries` in a script block whose code runs for each component: the compiler moves it into the component, where no step
 * finds an export. So is one in a block Bun does not parse, which would pass for a page without `entries`.
 */
function checkBlocks(file: string, source: string, shown: string): void {
  if (!SFC.test(file)) return
  const svelte = file.endsWith(".svelte")
  for (const { start, end, lang, tag } of scriptBlocks(source)) {
    const code = source.slice(start, end)
    const exported = exportsEntries(code, lang)
    if (typeof exported === "object") {
      const written = EXPORT.exec(mask(code, { jsx: lang === "tsx" || lang === "jsx" }))
      if (!written) continue
      throw entriesError(
        place(shown, lineOf(source, start + written.index)),
        `is in a <script> block that does not parse: ${exported.unparsed}`,
        "Correct the block",
      )
    }
    if (!exported || (svelte ? MODULE_SCRIPT.test(tag) : !SETUP_SCRIPT.test(tag))) continue
    const found = code.search(/\bentries\b/)
    throw svelte
      ? entriesError(
          place(shown, lineOf(source, start + found)),
          "is in the <script> of the component, which keeps the list in the browser's code",
          "Write it in a <script module> block",
        )
      : entriesError(
          place(shown, lineOf(source, start + found)),
          "is in <script setup>, which exports nothing",
          "Write it in a <script> block beside it",
        )
  }
}

/** The `export const entries = …` of a page file, without running it; `undefined` when it exports none. What the build cannot read is a `ScanError`. */
export function pageEntriesOf(file: string, source: string, shown: string): ScannedEntries | undefined {
  if (!/\bentries\b/.test(source)) return undefined
  if (isMdxPage(file)) return pageEntriesOf(`${file}.tsx`, mdxScript(source), shown)
  if (!SCRIPT_FILE.test(file) && !SFC.test(file)) return undefined
  checkBlocks(file, source, shown)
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
        throw entriesReadError(at)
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
