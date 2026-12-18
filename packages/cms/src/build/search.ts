import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E7110 } from "../diagnostics/HAMUR_E7110.ts"

/** The names of the collections of the app's `content.config.ts` that are read from rows, `store: "db"`. */
export async function dbCollections(rootDir: string): Promise<Set<string>> {
  const path = join(rootDir, "content.config.ts")
  if (!(await Bun.file(path).exists())) return new Set()
  const config = (await import(pathToFileURL(path).href)) as {
    default?: { collections?: Record<string, { store?: unknown }> }
  }
  const found = Object.entries(config.default?.collections ?? {}).filter(([, collection]) => collection.store === "db")
  return new Set(found.map(([name]) => name))
}

/** The build error of the first entry of `cms.search.collections` that is not a collection with `store: "db"`. */
export async function checkSearchCollections(rootDir: string, names: readonly string[]): Promise<void> {
  if (!names.length) return
  const known = await dbCollections(rootDir)
  names.forEach((name, index) => {
    if (!known.has(name)) throw new DiagnosticError(HAMUR_E7110, { index, name: JSON.stringify(name) })
  })
}
