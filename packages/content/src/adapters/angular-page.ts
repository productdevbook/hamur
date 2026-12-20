import { computed, type Signal } from "@angular/core"
import { injectAsyncData, injectHead, injectRoute, injectSeoMeta } from "@hamur/adapter-angular"
import type { CollectionName } from "../index.ts"
import type { PageEntry } from "../types.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"

export type { ContentPage }

/** The entry of `collection` whose `path` is the route path, `undefined` while it loads; reading it throws the 404 when there is none. */
export function injectContentPage<N extends CollectionName>(collection: N): Signal<ContentPage<N> | undefined> {
  checkPageCollection(collection)
  const route = injectRoute()
  const result = injectAsyncData<PageEntry | null>(
    () => pageKey(collection, route().path),
    () => loadPage(collection, route().path, route().fullPath),
  )
  const settled = computed(() => {
    const read = result.snapshot()
    if (read.status === "error") return { data: undefined, error: read.error as never, status: "error" }
    return { data: read.value, error: undefined, status: read.status === "resolved" ? "success" : "pending" }
  })
  const page = computed(() => settledPage(route().path, settled()))
  injectSeoMeta(() => pageSeo(settled().status === "success" ? settled().data : undefined))
  injectHead(() => pageHead(settled().status === "success" ? settled().data : undefined))
  return page as unknown as Signal<ContentPage<N> | undefined>
}
