import { defineCollection, defineContentConfig } from "@hamur/content"

export default defineContentConfig({
  collections: {
    docsEn: defineCollection({ type: "page", source: { include: "**/*.md", cwd: "en", prefix: "/" } }),
    docsFr: defineCollection({ type: "page", source: { include: "**/*.md", cwd: "fr", prefix: "/fr" } }),
  },
})
