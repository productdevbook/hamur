import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E7110 } from "../diagnostics/HAMUR_E7110.ts"

type Collection = { store?: unknown; type?: unknown }

/** The collections of the app's `content.config.ts`, by name, in its order. */
export async function contentCollections(rootDir: string): Promise<Record<string, Collection>> {
  const path = join(rootDir, "content.config.ts")
  if (!(await Bun.file(path).exists())) return {}
  const config = (await import(pathToFileURL(path).href)) as { default?: { collections?: Record<string, Collection> } }
  return config.default?.collections ?? {}
}

/** The collections of the app's `content.config.ts` that are read from rows, `store: "db"`, in its order. */
export async function dbCollectionsOf(rootDir: string): Promise<Array<[string, Collection]>> {
  return Object.entries(await contentCollections(rootDir)).filter(([, collection]) => collection.store === "db")
}

/** The names of the collections of the app's `content.config.ts` that are read from rows, `store: "db"`. */
export async function dbCollections(rootDir: string): Promise<Set<string>> {
  return new Set((await dbCollectionsOf(rootDir)).map(([name]) => name))
}

/** The build error of the first entry of `cms.search.collections` that is not a collection with `store: "db"`. */
export async function checkSearchCollections(rootDir: string, names: readonly string[]): Promise<void> {
  if (!names.length) return
  const known = await dbCollections(rootDir)
  names.forEach((name, index) => {
    if (!known.has(name)) throw new DiagnosticError(HAMUR_E7110, { index, name: JSON.stringify(name) })
  })
}
