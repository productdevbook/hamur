import type { SeoConfig } from "@hamur/seo"
import { defineConfig } from "hamur"
import seo2 from "@hamur/seo"

const seo = {
  llms: { title: "Example docs", description: "Guides and the API reference.", exclude: ["/drafts/**"] },
} satisfies SeoConfig

export default defineConfig({
  modules: [seo2],
  site: { url: "https://example.com", name: "Example" },
  seo,
})
