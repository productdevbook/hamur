import { defineHandler } from "hamur/server"
import type { SitemapEntry } from "@hamur/seo"
import { queryCollection } from "@hamur/content/server"

/** The `seo.sitemap` source for the pages of the `docs` collection, which no page route lists. */
export const docsSitemap = defineHandler({
  route: "/_sitemap/docs",
  method: "GET",
  async handler(_, { event }) {
    const pages = await queryCollection(event, "docs").select("path").all()
    return pages.map((page): SitemapEntry => ({ loc: String(page.path) }))
  },
})
