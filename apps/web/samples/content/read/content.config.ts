import { defineCollection, defineContentConfig } from "@hamur/content"

export default defineContentConfig({
  collections: {
    docs: defineCollection({ type: "page", source: "docs/**/*.md" }),
    guides: defineCollection({ type: "page", source: "guides/**/*.md", read: "signedIn" }),
  },
})
