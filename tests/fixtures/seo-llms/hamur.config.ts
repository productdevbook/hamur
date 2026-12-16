import seo from "@hamur/seo"
import content from "@hamur/content"

export default {
  framework: "html",
  use: [seo({ llms: true }), content({ raw: true })],
  site: { url: "https://example.com", name: "Example", description: "An example site." },
  routeRules: { "/admin/**": { noindex: true }, "/old": { redirect: "/about" } },
}
