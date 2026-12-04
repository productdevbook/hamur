import { defineCollection, defineContentConfig, defineLiveCollection } from "@hamur/content"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "hamur/server"

interface Post {
  date: string
  tags: string[]
  cover?: string
}

interface Author {
  name: string
  born: Date
}

export const POST_SCHEMA = {
  type: "object",
  properties: {
    date: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
    cover: { type: "string" },
  },
  required: ["date"],
}

export const AUTHOR_SCHEMA = {
  type: "object",
  properties: { name: { type: "string" }, born: { type: "string", format: "date" } },
  required: ["name", "born"],
}

type Typed<Output> = StandardSchemaV1<Record<string, unknown>, Output> &
  StandardJSONSchemaV1<Record<string, unknown>, Output>

const post: Typed<Post> = {
  "~standard": {
    version: 1,
    vendor: "content-types",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.date !== "string") return { issues: [{ message: "Expected string", path: ["date"] }] }
      return { value: { date: data.date, tags: Array.isArray(data.tags) ? (data.tags as string[]) : [] } }
    },
    jsonSchema: { input: () => POST_SCHEMA, output: () => POST_SCHEMA },
  },
}

const author: Typed<Author> = {
  "~standard": {
    version: 1,
    vendor: "content-types",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.name !== "string") return { issues: [{ message: "Expected string", path: ["name"] }] }
      return { value: { name: data.name, born: new Date(String(data.born)) } }
    },
    jsonSchema: { input: () => AUTHOR_SCHEMA, output: () => AUTHOR_SCHEMA },
  },
}

interface Product {
  sku: string
  price: number
}

const products: Product[] = [{ sku: "a", price: 1 }]

export default defineContentConfig({
  collections: {
    news: defineLiveCollection({
      loader: {
        name: "feed",
        loadCollection: (filter?: { section: string }) => ({
          entries: [{ id: filter?.section ?? "all", data: { headline: "Hello" } }],
        }),
        loadEntry: (filter: { id: string }) => ({ id: filter.id, data: { headline: "Hello" } }),
      },
      schema: post,
    }),
    shop: defineLiveCollection({
      loader: {
        loadCollection: () => ({ entries: products.map((product) => ({ id: product.sku, data: product })) }),
        loadEntry: (filter: { sku: string }) => {
          const product = products.find((item) => item.sku === filter.sku)
          return product && { id: product.sku, data: product }
        },
      },
    }),
    blog: defineCollection({ type: "page", source: "blog/**/*.md", schema: post }),
    authors: defineCollection({ type: "data", source: "authors/*.json", schema: author }),
    notes: defineCollection({ type: "page", source: "notes/*.md" }),
  },
})
