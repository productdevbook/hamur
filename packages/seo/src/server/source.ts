import type { HamurEvent } from "hamur/server"
import type { SitemapEntry, SitemapPage } from "../types.ts"

/** What a source is asked for: the whole list for `limit: 0` at `offset: 0` when it is unpaged, else the rows `[offset, offset + limit)`. */
export interface SitemapSourcePage {
  offset: number
  limit: number
}

export type SitemapSource = (event: HamurEvent, page: SitemapSourcePage) => Promise<SitemapEntry[] | SitemapPage>

/** The default export of a file `addSitemapSource` names: the sitemap calls it in process with the request's event. */
export function defineSitemapSource(source: SitemapSource): SitemapSource {
  return source
}
