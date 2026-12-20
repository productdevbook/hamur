import type { CollectionDefinition, ContentEntry } from "../types.ts"
import { entriesOf, type LoadedChunk } from "./generated.ts"
import type { ReadGrant } from "./grant.ts"

/** One chunk of a collection, with the `id` of its first and last entry. */
export interface StoredChunk {
  first: string
  last: string
  load(): Promise<LoadedChunk>
}

export interface StoredCollection {
  type: CollectionDefinition["type"]
  expose: boolean
  order?: CollectionDefinition["order"]
  /** Who may read it; left out, every visitor. */
  read?: CollectionDefinition["read"]
  /** `"db"`: the entries are rows, read through the store `setDbStore` sets. */
  store?: "db"
  /** `store: "db"` with `source`: the rows of the request's tenant are merged over the file entries at each query. */
  mixed?: true
  /** Imports the whole collection as one JSON chunk (`hamur dev`). */
  load?(): Promise<LoadedChunk>
  /** The collection's chunks in source order, each imported on the collection's first read. */
  chunks?: StoredChunk[]
}

export interface ContentStore {
  readonly collections: Readonly<Record<string, Omit<StoredCollection, "load">>>
  /** The collection's entries in source order; its chunks are imported together on the first call in a process. */
  entries(grant: ReadGrant): Promise<ContentEntry[]>
}

export interface StoreOptions {
  /** `false` calls `load` on every read: `hamur dev`'s loader reads the entries as they are now. Default `true`. */
  cache?: boolean
}

/** The store the server reads, over the chunks `#hamur/content/store` lists. */
export function createStore(
  collections: Record<string, StoredCollection>,
  { cache = true }: StoreOptions = {},
): ContentStore {
  const loaded = new Map<string, Promise<ContentEntry[]>>()
  const read = async ({ load, chunks = [] }: StoredCollection): Promise<ContentEntry[]> =>
    load ? entriesOf(await load()) : (await Promise.all(chunks.map((chunk) => chunk.load()))).flatMap(entriesOf)
  return {
    collections: Object.fromEntries(
      Object.entries(collections).map(([name, { load: _, chunks: __, ...meta }]) => [name, meta]),
    ),
    entries({ collection: name }) {
      const collection = Object.hasOwn(collections, name) ? collections[name] : undefined
      if (!collection)
        return Promise.reject(new TypeError(`content: "${name}" is not a collection of content.config.ts`))
      if (!cache) return read(collection)
      let entries = loaded.get(name)
      if (!entries) {
        entries = read(collection)
        loaded.set(name, entries)
        entries.catch(() => loaded.delete(name))
      }
      return entries
    },
  }
}
