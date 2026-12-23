import { jsxOf, mask, scriptBlocks } from "./source-scan.ts"

// The specifier is only looked at: taken, the end of a string such as "An import" would hide the import after it.
const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(?\s*)(?=(["'])([^"'\n]+)\1(?:\s*,\s*\{\s*with\s*:\s*\{\s*type\s*:\s*(["'])([\w-]+)\3|\s*(?:with|assert)\s*\{\s*type\s*:\s*(["'])([\w-]+)\5)?)/g

/** One import of a specifier: its attribute `type` (`"file"` without one) and where the statement starts, 1-based. */
export interface ImportUse {
  type: string
  line: number
  column: number
}

/** The `import` or `export` keyword that opens the statement whose `from` clause is at `at`. */
function statementStart(source: string, at: number): number {
  let start = at
  for (const keyword of source.slice(0, at).matchAll(/\b(?:import|export)\b/g)) start = keyword.index
  return start
}

/** Tells whether an offset of `source` is in no comment and no string of a script; the markup of a `.vue` or `.svelte` file counts as code. */
function codeOf(source: string, path: string): (at: number) => boolean {
  const scripts = /\.(?:vue|svelte)$/.test(path)
    ? scriptBlocks(source).map(({ start, end, lang }) => ({ start, end, jsx: lang.endsWith("x") }))
    : [{ start: 0, end: source.length, jsx: jsxOf(path) }]
  const masked = scripts.map(({ start, end, jsx }) => ({ start, end, text: mask(source.slice(start, end), { jsx }) }))
  return (at) => {
    const script = masked.find(({ start, end }) => at >= start && at < end)
    return !script || script.text[at - script.start] !== " "
  }
}

/** Per string-literal specifier of an import, `export … from` or dynamic `import()` in `source`, the text of `path`: every use of it. */
export function importUses(source: string, path: string): Map<string, ImportUse[]> {
  const uses = new Map<string, ImportUse[]>()
  const isCode = codeOf(source, path)
  for (const found of source.matchAll(IMPORT_SPECIFIER)) {
    if (!isCode(found.index)) continue
    const start = found[0].startsWith("import") ? found.index : statementStart(source, found.index)
    const before = source.slice(0, start)
    const line = before.split("\n").length
    const list = uses.get(found[2]!) ?? []
    list.push({ type: found[4] ?? found[6] ?? "file", line, column: start - before.lastIndexOf("\n") })
    uses.set(found[2]!, list)
  }
  return uses
}

/** Whether an import's attributes name a loader of Bun; `"file"`, the URL an asset import gives anyway, does not count. */
export const isTyped = (attributes: Record<string, string> | undefined): boolean =>
  attributes?.type !== undefined && attributes.type !== "file"
