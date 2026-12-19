import { defineCollection, defineContentConfig } from "@hamur/content"
import { std } from "hamur/server"

const title = std.string({ min: 1, max: 200 })
const description = std.optional(std.string({ max: 300 }))

export default defineContentConfig({
  collections: {
    // files: content/changelog/*.md, read at build
    changelog: defineCollection({ type: "page", source: "changelog/*.md", schema: std.object({ title }) }),
    // database: written in the admin
    posts: defineCollection({ type: "page", store: "db", schema: std.object({ title, description }) }),
    // both: the files of content/docs/, which the admin may edit
    docs: defineCollection({
      type: "page",
      source: "docs/*.md",
      store: "db",
      schema: std.object({ title, description }),
    }),
  },
})
