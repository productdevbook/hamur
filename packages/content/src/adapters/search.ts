import { searchLoaders } from "../runtime/search-loaders.ts"
import { createSearchCollection, type SearchCollection } from "../runtime/search-store.ts"

export type { SearchHit } from "../runtime/search.ts"
export type { SearchOptions, SearchStatus } from "../runtime/search-store.ts"

export interface UseSearchCollectionOptions {
  /** Loads the index when the component mounts instead of on the first `search()`; default `false`. */
  immediate?: boolean
}

const collections = new Map<string, SearchCollection>()

/** The collection's search state, one per page load; throws for a collection that `content.search.collections` does not list. */
export function searchCollectionOf(name: string): SearchCollection {
  const searches = searchLoaders()
  const load = Object.hasOwn(searches, name) ? searches[name] : undefined
  if (!load)
    throw new Error(
      `useSearchCollection(${JSON.stringify(name)}): add ${JSON.stringify(name)} to content.search.collections`,
    )
  let collection = collections.get(name)
  if (!collection) collections.set(name, (collection = createSearchCollection(load)))
  return collection
}

/** `hamur dev`: the collection's index, when a page loaded it, is loaded again. */
export function forgetSearch(name: string): void {
  collections.get(name)?.reset()
}

export const ignore = (): void => {}
