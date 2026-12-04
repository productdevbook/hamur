import { readFileSync, statSync } from "node:fs"

const IMPORT_SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\1(?:\s*,\s*\{\s*with\s*:\s*\{\s*type\s*:\s*(["'])([\w-]+)\3|\s*(?:with|assert)\s*\{\s*type\s*:\s*(["'])([\w-]+)\5)?/g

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

/** Per string-literal specifier of an import, `export … from` or dynamic `import()` in `source`: every use of it. */
export function importUses(source: string): Map<string, ImportUse[]> {
  const uses = new Map<string, ImportUse[]>()
  for (const found of source.matchAll(IMPORT_SPECIFIER)) {
    const start = found[0].startsWith("import") ? found.index : statementStart(source, found.index)
    const before = source.slice(0, start)
    const line = before.split("\n").length
    const list = uses.get(found[2]!) ?? []
    list.push({ type: found[4] ?? found[6] ?? "file", line, column: start - before.lastIndexOf("\n") })
    uses.set(found[2]!, list)
  }
  return uses
}

/** The uses of a specifier in an importer file, parsed once per `mtimeMs`; undefined for an importer that is not a readable file. */
export function createImportReader(): (importer: string, namespace: string, path: string) => ImportUse[] | undefined {
  const importers = new Map<string, { mtimeMs: number; uses: Map<string, ImportUse[]> }>()
  return (importer, namespace, path) => {
    if (!importer || (namespace && namespace !== "file")) return undefined
    try {
      const mtimeMs = statSync(importer).mtimeMs
      let entry = importers.get(importer)
      if (!entry || entry.mtimeMs !== mtimeMs) {
        entry = { mtimeMs, uses: importUses(readFileSync(importer, "utf8")) }
        importers.set(importer, entry)
      }
      return entry.uses.get(path)
    } catch {
      return undefined
    }
  }
}
