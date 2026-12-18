import seo from "@hamur/seo"
import { defineConfig } from "hamur"
import posts from "./modules/posts.ts"

export default defineConfig(() => ({
  framework: "html",
  use: [seo({ sitemap: { sources: ["/_sitemap/urls"] } }), posts()],
  site: {
    url: "https://example.com",
    tenants: [
      { id: "a", hosts: ["a.com"], url: "https://shared.example" },
      { id: "b", hosts: ["b.com"], url: "https://shared.example" },
    ],
  },
}))
