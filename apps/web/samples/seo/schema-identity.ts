import type { SeoConfig } from "@hamur/seo"
import { defineConfig } from "hamur"
import seo2 from "@hamur/seo"

const seo = {
  schemaOrg: {
    identity: {
      "@type": "Organization",
      name: "Example Ltd",
      logo: "/logo.png",
      sameAs: ["https://github.com/example", "https://mastodon.social/@example"],
    },
  },
} satisfies SeoConfig

export default defineConfig({
  modules: [seo2],
  site: { url: "https://example.com", name: "Example" },
  seo,
})
