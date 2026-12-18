/// <reference path="../env.d.ts" />
import { definePlugin } from "hamur/app"
import { isPrerender } from "hamur/server/internal"
import { searchIndexes } from "../server/site-search.ts"
import type { CmsSearchPayload } from "./search-client.ts"

/** Writes the hash of each search index of the request's site into the page's payload; a prerendered page has no site's index to name. */
export default definePlugin(async (app) => {
  const { event } = app
  if (!event || import.meta.prerender === true || isPrerender(event.request)) return
  try {
    const search = await searchIndexes.hashes(event)
    app.modulePayload.cms = { ...(app.modulePayload.cms as object | undefined), search } satisfies CmsSearchPayload
  } catch (error) {
    event.log.error(error, "cms: the search indexes of this page could not be read, so its search fails")
  }
})
