import type { HamurEvent } from "hamur/server"
import type { ContentEntry } from "../types.ts"
import type { ReadGrant } from "./grant.ts"
import type { CollectionQuery, QueriedCollection } from "./query.ts"
import type { SearchIndex } from "./search.ts"
import type { ContentStore } from "./store.ts"

let current: ContentStore | undefined

/** The door's plugin hands over `#hamur/content/store` at start, so `queryCollection` reaches it without the client graph importing it. */
export function setServerStore(store: ContentStore): void {
  current = store
}

export function serverStore(): ContentStore | undefined {
  return current
}

/** What answers the queries of the collections with `store: "db"`. */
export interface DbStore {
  /**
   * The entries `query` finds in the collection of `grant`, its one entry alone with `grant.only`, in its order, or their number with `query.count`; `select` is applied by the caller, so a field costly to
   * make may be a getter.
   * `event` is the request a query from a handler names; without it the query runs for the request in context, or at build.
   */
  query(grant: ReadGrant, query: CollectionQuery, event?: HamurEvent): Promise<ContentEntry[] | number>
  /**
   * The file entries of a mixed collection with the rows of the request's tenant merged over them: a row overrides the entry of
   * its `id` field by field (`body` whole), a hidden row removes it, the entries of rows alone follow the files. `event` as in `query`;
   * with `locale` the entries in it, as `query.locale` reads them.
   */
  merge(grant: ReadGrant, files: readonly ContentEntry[], event?: HamurEvent, locale?: string): Promise<ContentEntry[]>
  /**
   * The collection `name` made at run time on the site of `event`, whose entries `query` finds; asked for a name
   * `content.config.ts` does not have, by `queryCollection(event, name)` alone.
   */
  collection?(name: string, event: HamurEvent): Promise<QueriedCollection | undefined>
  /** The id of the entry of `collection` that the preview link of `event` opens, for a reader who may not read the collection. */
  previewed?(event: HamurEvent, collection: string): string | undefined
  /** Whether the policies let the user of `event` view `collection`, asked of one with `read: "policy"`; left out, nobody. */
  mayView?(event: HamurEvent, collection: string): Promise<boolean>
  /** What reads the search index of the collection of `grant` for the request's tenant; `undefined` for a collection without one. */
  searchIndex?(grant: ReadGrant): ((event: HamurEvent) => Promise<SearchIndex>) | undefined
}

let db: DbStore | undefined

/** Sets the store of the collections with `store: "db"`; `@hamur/cms` sets it at start and, on the static preset, at build. */
export function setDbStore(store: DbStore): void {
  db = store
}

export function dbStore(): DbStore | undefined {
  return db
}
