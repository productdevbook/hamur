import { defineCollection, defineContentConfig } from "@hamur/content"
import { std } from "hamur/server"

const title = std.string({ min: 1, max: 200 })
const description = std.optional(std.string({ max: 300 }))

export default defineContentConfig({
  collections: {
    pages: defineCollection({ type: "page", store: "db", schema: std.object({ title, description }) }),
    posts: defineCollection({
      type: "page",
      store: "db",
      order: ["date", "DESC"],
      schema: std.object({
        title,
        description,
        date: std.optional(std.string({ pattern: /^\d{4}-\d{2}-\d{2}$/ })),
      }),
    }),
  },
})
