import seo from "@hamur/seo"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [seo({ robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }], blockAiBots: true } })],
  app: { manifest: { short_name: "Ex", display: "standalone" } },
  site: { url: "https://example.com", name: "Example" },
  routeRules: { "/admin/**": { noindex: true } },
}))
