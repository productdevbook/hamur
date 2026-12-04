import { defineCollection, defineContentConfig, image } from "@hamur/content"
import { array, object, optional, string } from "./schema.ts"

export default defineContentConfig({
  collections: {
    blog: defineCollection({
      type: "page",
      source: "blog/**/*.md",
      schema: object({ date: string(), tags: optional(array(string())), cover: optional(image()) }),
      order: ["date", "DESC"],
    }),
    authors: defineCollection({
      type: "data",
      source: "authors/*.yml",
      expose: false,
      schema: object({ name: string() }),
    }),
    docs: defineCollection({
      type: "page",
      source: {
        repository: "https://github.com/example/docs",
        branch: "main",
        include: "guides/**/*.md",
        prefix: "/docs",
      },
    }),
  },
})
