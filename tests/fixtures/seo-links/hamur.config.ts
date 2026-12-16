import seo from "@hamur/seo"

export default {
  framework: "html",
  use: [seo()],
  site: { url: "https://example.com" },
  routeRules: { "/old": { redirect: "/b" } },
}
