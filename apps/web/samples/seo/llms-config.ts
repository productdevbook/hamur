import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [
    seo({
      llms: { title: "Example docs", description: "Guides and the API reference.", exclude: ["/drafts/**"] },
    }),
  ],
  site: { url: "https://example.com", name: "Example" },
}))
