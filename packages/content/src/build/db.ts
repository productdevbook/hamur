import { DiagnosticError, hasModule, runtimeName, type HamurContext } from "hamur/kit"
import { dbStore } from "../runtime/server-store.ts"
import type { CollectionDefinition, ContentConfig, ContentEntry } from "../types.ts"
import { HAMUR_E5392 } from "../diagnostics/HAMUR_E5392.ts"

/** The collections with `store: "db"`, with or without `source`, in the order of `content.config.ts`. */
export const dbCollections = (config: ContentConfig): Array<[string, CollectionDefinition]> =>
  Object.entries(config.collections).filter(([, collection]) => collection.store === "db")

/** A collection whose entries are only rows: `store: "db"` without `source`. */
export const rowsOnly = (collection: CollectionDefinition): boolean =>
  collection.store === "db" && collection.source === undefined

/** On a server preset the build writes nothing of a db collection; on the static preset it reads the rows at build. */
export const buildsRows = (hamur: HamurContext): boolean => runtimeName(hamur.options.preset) === "static"

/** The rows-only collections read at run time: every one but in a static build; `hamur dev` reads them from its server. */
export const runTimeRows = (config: ContentConfig, hamur: HamurContext): Set<string> =>
  new Set(
    buildsRows(hamur) && !hamur.options.dev
      ? []
      : Object.entries(config.collections)
          .filter(([, collection]) => rowsOnly(collection))
          .map(([name]) => name),
  )

/** Every entry of a rows-only collection, in its order, as the build reads it for the static preset. */
export async function rowsAtBuild(name: string, { order }: CollectionDefinition): Promise<ContentEntry[]> {
  const store = dbStore()
  if (!store) throw new DiagnosticError(HAMUR_E5392, { name })
  return (await store.query(name, order ? { order: [order] } : {})) as ContentEntry[]
}

/** Fails the build when a collection has `store: "db"` and `@hamur/cms` is not in `use`. */
export function setupDb(config: ContentConfig, hamur: HamurContext): void {
  const [first] = dbCollections(config)
  if (!first) return
  hamur.hooks.hook("modules:done", () => {
    if (!hasModule("@hamur/cms")) throw new DiagnosticError(HAMUR_E5392, { name: first[0] })
  })
}
