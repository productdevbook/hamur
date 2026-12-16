import seo from "@hamur/seo"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [seo()],
  site: { url: "https://example.com" },
  routeRules: { "/old": { redirect: "/b" } },
}))
