import seo from "@hamur/seo"

export default {
  framework: "html",
  modules: [seo],
  site: { url: "https://example.com" },
  routeRules: { "/old": { redirect: "/b" } },
}
