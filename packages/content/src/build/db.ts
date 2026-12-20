import { DiagnosticError, hasModule, runtimeName, type HamurContext } from "hamur/kit"
import { appGrant } from "../runtime/grant.ts"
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

/** A collection of files and rows: `store: "db"` with `source`. */
export const isMixed = (collection: CollectionDefinition): boolean =>
  collection.store === "db" && collection.source !== undefined

const readAtRunTime = (
  config: ContentConfig,
  hamur: HamurContext,
  test: (collection: CollectionDefinition) => boolean,
) =>
  new Set(
    buildsRows(hamur) && !hamur.options.dev
      ? []
      : Object.entries(config.collections)
          .filter(([, collection]) => test(collection))
          .map(([name]) => name),
  )

/** The rows-only collections read at run time: every one but in a static build; `hamur dev` reads them from its server. */
export const runTimeRows = (config: ContentConfig, hamur: HamurContext): Set<string> =>
  readAtRunTime(config, hamur, rowsOnly)

/** The mixed collections whose rows are merged at run time: every one but in a static build, which merges them once. */
export const runTimeMixed = (config: ContentConfig, hamur: HamurContext): Set<string> =>
  readAtRunTime(config, hamur, isMixed)

/** Every entry of a rows-only collection, in its order, as the build reads it for the static preset. */
export async function rowsAtBuild(name: string, { order }: CollectionDefinition): Promise<ContentEntry[]> {
  const store = dbStore()
  if (!store) throw new DiagnosticError(HAMUR_E5392, { name })
  return (await store.query(appGrant(name), order ? { order: [order] } : {})) as ContentEntry[]
}

/** The file entries of a mixed collection with the base site's rows merged over them, as the build reads it for the static preset. */
export async function mixedAtBuild(name: string, files: readonly ContentEntry[]): Promise<ContentEntry[]> {
  const store = dbStore()
  if (!store) throw new DiagnosticError(HAMUR_E5392, { name })
  return store.merge(appGrant(name), files)
}

/** The ids of the merged entries of a mixed collection a row added or changed; every other one is its file entry as built. */
export function rowEntryIds(files: readonly ContentEntry[], merged: readonly ContentEntry[]): Set<string> {
  const built = new Map(files.map((entry) => [entry.id, JSON.stringify(entry)]))
  return new Set(merged.filter((entry) => built.get(entry.id) !== JSON.stringify(entry)).map(({ id }) => id))
}

/** Fails the build when a collection has `store: "db"` and `@hamur/cms` is not in `use`. */
export function setupDb(config: ContentConfig, hamur: HamurContext): void {
  const [first] = dbCollections(config)
  if (!first) return
  hamur.hooks.hook("modules:done", () => {
    if (!hasModule("@hamur/cms")) throw new DiagnosticError(HAMUR_E5392, { name: first[0] })
  })
}
