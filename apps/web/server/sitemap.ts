import { defineHandler } from "hamur/server"
import type { SitemapEntry } from "@hamur/seo"
import { queryCollection } from "@hamur/content/server"
import { releasePath } from "../lib/changelog.ts"
import { changelogOf } from "./changelog.ts"

/** The `seo.sitemap` source for the pages that no page route lists: those of the `docs` collection and of the releases. */
export const docsSitemap = defineHandler({
  route: "/_sitemap/docs",
  method: "GET",
  async handler(_, { event }): Promise<SitemapEntry[]> {
    const pages = await queryCollection(event, "docs").select("path").all()
    return [
      ...pages.map((page) => ({ loc: String(page.path) })),
      ...changelogOf(event).releases.map(({ version, date }) => ({ loc: releasePath(version), lastmod: date })),
    ]
  },
})
