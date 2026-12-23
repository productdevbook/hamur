import { defineCollection, defineContentConfig } from "@hamur/content"
import { std } from "hamur/server"

export default defineContentConfig({
  collections: {
    pages: defineCollection({ type: "page", store: "db", schema: std.object({ title: std.string({ min: 1 }) }) }),
  },
})
