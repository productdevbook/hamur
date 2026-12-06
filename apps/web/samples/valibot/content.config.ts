import { defineCollection, defineContentConfig } from "@hamur/content"
import * as v from "valibot"

export default defineContentConfig({
  collections: {
    blog: defineCollection({
      type: "page",
      source: "blog/**/*.md",
      schema: v.object({ date: v.string(), tags: v.optional(v.array(v.string())) }),
    }),
  },
})
