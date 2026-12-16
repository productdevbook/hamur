import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [
    seo({
      schemaOrg: {
        identity: {
          "@type": "Organization",
          name: "Example Ltd",
          logo: "/logo.png",
          sameAs: ["https://github.com/example", "https://mastodon.social/@example"],
        },
      },
    }),
  ],
  site: { url: "https://example.com", name: "Example" },
}))
