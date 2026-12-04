import type { SeoConfig } from "@hamur/seo"
import { defineConfig } from "hamur"
import seo2 from "@hamur/seo"

const seo = {
  robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }], blockAiBots: true },
  sitemap: { sources: ["/_sitemap/posts"], exclude: ["/legal/**"] },
} satisfies SeoConfig

export default defineConfig({
  framework: "react",
  modules: [seo2],
  site: {
    url: "https://example.com",
    name: "Example",
    description: "Notes on building for the web",
    canonicalQuery: ["page"],
  },
  seo,
  routeRules: { "/admin/**": { noindex: true } },
  app: {
    head: { link: [{ rel: "alternate", type: "application/rss+xml", title: "Blog", href: "/feed.xml" }] },
    manifest: {
      short_name: "Example",
      display: "standalone",
      theme_color: "#0b5fff",
      icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    },
  },
})
