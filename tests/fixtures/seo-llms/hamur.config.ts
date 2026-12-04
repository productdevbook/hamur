import seo from "@hamur/seo"
import content from "@hamur/content"

export default {
  framework: "html",
  modules: [seo, content],
  site: { url: "https://example.com", name: "Example", description: "An example site." },
  content: { raw: true },
  seo: { llms: true },
  routeRules: { "/admin/**": { noindex: true }, "/old": { redirect: "/about" } },
}
