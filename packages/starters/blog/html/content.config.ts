import { defineCollection, defineContentConfig } from "@hamur/content"

export default defineContentConfig({
  collections: {
    blog: defineCollection({ type: "page", source: "blog/*.md", order: ["date", "DESC"] }),
  },
})
