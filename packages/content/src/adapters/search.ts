import searches from "../runtime/search-loaders.ts"
import { searchOption } from "../runtime/search-option.ts"
import { createSearchCollection, type SearchCollection } from "../runtime/search-store.ts"

export type { SearchHit } from "../runtime/search.ts"
export type { SearchOptions, SearchStatus } from "../runtime/search-store.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5376 } from "../diagnostics/HAMUR_E5376.ts"
import { HAMUR_E5390 } from "../diagnostics/HAMUR_E5390.ts"

export interface UseSearchCollectionOptions {
  /** Loads the index when the component mounts instead of on the first `search()`; default `false`. */
  immediate?: boolean
}

const collections = new Map<string, SearchCollection>()

/** The collection's search state, one per page load and, on the server, one per call, whose `search()` and `init()` reject; throws for a collection that neither `content.search.collections` nor `cms.search.collections` lists. */
export function searchCollectionOf(name: string): SearchCollection {
  const load = Object.hasOwn(searches, name) ? searches[name] : undefined
  if (!load)
    throw new DiagnosticError(HAMUR_E5376, {
      call: "useSearchCollection",
      name: JSON.stringify(name),
      option: searchOption(load),
    })
  if (import.meta.server)
    return createSearchCollection(() => {
      throw new DiagnosticError(HAMUR_E5390, { name: JSON.stringify(name) })
    })
  let collection = collections.get(name)
  if (!collection) collections.set(name, (collection = createSearchCollection(load)))
  return collection
}

/** `hamur dev`: the collection's index, when a page loaded it, is loaded again. */
export function forgetSearch(name: string): void {
  collections.get(name)?.reset()
}

export const ignore = (): void => {}
