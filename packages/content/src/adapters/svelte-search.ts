import { onMount } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import {
  ignore,
  searchCollectionOf,
  type SearchHit,
  type SearchOptions,
  type SearchStatus,
  type UseSearchCollectionOptions,
} from "./search.ts"

export type { SearchHit, SearchOptions, SearchStatus, UseSearchCollectionOptions }

export interface UseSearchCollectionResult {
  readonly status: SearchStatus
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or at mount with `immediate`; `status` is reactive where it is read. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const collection = searchCollectionOf(name)
  const subscribe = createSubscriber((update) => collection.subscribe(update))
  if (immediate) onMount(() => void collection.init().catch(ignore))
  return {
    get status() {
      subscribe()
      return collection.status
    },
    search: collection.search,
    init: collection.init,
  }
}
