import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [seo()],
  site: {
    url: "https://example.com",
    name: "Example",
    tenants: [
      { id: "a", hosts: ["a.com", "www.a.com"], url: "https://a.com", name: "A" },
      { hosts: ["staging.b.com"], url: "https://staging.b.com", indexable: false },
    ],
  },
}))
