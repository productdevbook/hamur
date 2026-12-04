import { defineCollection, defineContentConfig, defineTransformer } from "@hamur/content"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"

type Post = { date: string; tags: string[] } & Record<string, unknown>

const POST_SCHEMA = {
  type: "object",
  required: ["date"],
  properties: { date: { type: "string" }, tags: { type: "array", items: { type: "string" } } },
}

const post: StandardSchemaV1<Record<string, unknown>, Post> & StandardJSONSchemaV1<Record<string, unknown>, Post> = {
  "~standard": {
    version: 1,
    vendor: "content-basic",
    jsonSchema: { input: () => POST_SCHEMA, output: () => POST_SCHEMA },
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.date !== "string") return { issues: [{ message: "Expected string", path: ["date"] }] }
      return { value: { ...data, date: data.date, tags: Array.isArray(data.tags) ? (data.tags as string[]) : [] } }
    },
  },
}

const txt = defineTransformer({
  name: "txt",
  extensions: [".txt"],
  parse: ({ body }) => {
    const [title = "", ...rest] = body.trimEnd().split("\n")
    return { title, text: rest.join("\n") }
  },
  transform: (entry) => (entry.extension === "txt" ? { ...entry, kind: "note" } : entry),
})

export default defineContentConfig({
  transformers: [txt],
  collections: {
    blog: defineCollection({ type: "page", source: "blog/**/*.md", schema: post, order: ["date", "DESC"] }),
    docs: defineCollection({ type: "page", source: { include: "**/*.md", cwd: "docs", prefix: "/docs" } }),
    authors: defineCollection({ type: "data", source: "authors/*.yml", expose: false }),
    tables: defineCollection({ type: "data", source: "tables/*" }),
    notes: defineCollection({ type: "data", source: "notes/*.txt" }),
  },
})
