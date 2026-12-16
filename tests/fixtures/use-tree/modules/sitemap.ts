import { defineModule } from "hamur/kit"

export interface SitemapOptions {
  hostname: string
  exclude: string[]
  changefreq: "daily" | "weekly" | "monthly"
}

export default defineModule<SitemapOptions>({
  meta: { name: "sitemap" },
  defaults: { exclude: [], changefreq: "weekly" },
  setup() {},
})
