import { useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-svelte"
import type { CollectionName } from "../index.ts"
import type { PageEntry } from "../types.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"

export type { ContentPage }

export interface UseContentPageResult<N extends string> {
  /** The entry whose `path` is the route path, `undefined` while it loads; reading it throws the 404 when there is none. */
  readonly page: ContentPage<N> | undefined
}

/** The entry of `collection` whose `path` is the route path; `page` is reactive where it is read. */
export function useContentPage<N extends CollectionName>(collection: N): UseContentPageResult<N> {
  checkPageCollection(collection)
  const route = useRoute()
  const result = useAsyncData<PageEntry | null>(
    () => pageKey(collection, route.path),
    () => loadPage(collection, route.path, route.fullPath),
  )
  const read = () => settledPage(route.path, { data: result.data, error: result.error, status: result.status })
  useSeoMeta(() => pageSeo(result.status === "success" ? result.data : undefined))
  useHead(() => pageHead(result.status === "success" ? result.data : undefined))
  return {
    get page() {
      return read() as unknown as ContentPage<N> | undefined
    },
  }
}
