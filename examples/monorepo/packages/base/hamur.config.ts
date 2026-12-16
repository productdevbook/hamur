import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [
    seo({
      robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }] },
      sitemap: false,
    }),
  ],
}))
