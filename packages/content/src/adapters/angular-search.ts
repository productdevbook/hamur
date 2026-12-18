import { DestroyRef, afterNextRender, inject, signal, type Signal } from "@angular/core"
import {
  ignore,
  searchCollectionOf,
  type SearchHit,
  type SearchOptions,
  type SearchStatus,
  type UseSearchCollectionOptions,
} from "./search.ts"

export type { SearchHit, SearchOptions, SearchStatus, UseSearchCollectionOptions }

export interface InjectSearchCollectionResult {
  status: Signal<SearchStatus>
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or once the page has rendered in the browser with `immediate`; `status` is a signal. */
export function injectSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): InjectSearchCollectionResult {
  const collection = searchCollectionOf(name)
  const status = signal<SearchStatus>(collection.status)
  inject(DestroyRef).onDestroy(collection.subscribe(() => status.set(collection.status)))
  if (immediate) afterNextRender(() => void collection.init().catch(ignore))
  return { status: status.asReadonly(), search: collection.search, init: collection.init }
}
