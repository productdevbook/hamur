import seo from "@hamur/seo"

export default {
  framework: "html",
  modules: [seo],
  app: { manifest: { short_name: "Ex", display: "standalone" } },
  site: { url: "https://example.com", name: "Example" },
  seo: { robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }], blockAiBots: true } },
  routeRules: { "/admin/**": { noindex: true } },
}
