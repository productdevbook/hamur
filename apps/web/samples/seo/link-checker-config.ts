import type { SeoConfig } from "@hamur/seo"
import { defineConfig } from "hamur"
import seo2 from "@hamur/seo"

const seo = {
  linkChecker: {
    failOnError: true,
    external: false,
    report: ["markdown"],
    exclude: ["/legacy/**"],
    rules: { "trailing-slash": false, uppercase: "error" },
  },
} satisfies SeoConfig

export default defineConfig({
  modules: [seo2],
  site: { url: "https://example.com" },
  seo,
})
