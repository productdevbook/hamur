import { defineCollection, defineContentConfig, defineLiveCollection, glob } from "@hamur/content"
import { $fetch, type StandardSchemaV1 } from "hamur/server"

interface CmsPost {
  id: string
  title: unknown
  published: string
  updated: string
  body?: string
}

const post: StandardSchemaV1<unknown, { title: string; published: Date }> = {
  "~standard": {
    version: 1,
    vendor: "content-live",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.title !== "string") return { issues: [{ message: "Expected string", path: ["title"] }] }
      return { value: { title: data.title, published: new Date(String(data.published)) } }
    },
  },
}

const entryOf = (item: CmsPost, body: boolean) => ({
  id: item.id,
  data: { title: item.title, published: item.published },
  ...(body && item.body !== undefined ? { body: item.body } : {}),
  cacheHint: { lastModified: new Date(item.updated) },
})

export default defineContentConfig({
  collections: {
    notes: defineCollection({ type: "data", loader: glob({ pattern: "notes/*.yml" }) }),
    posts: defineLiveCollection({
      loader: {
        name: "cms",
        async loadCollection(filter?: { tag?: string }) {
          const items = (await $fetch("/api/cms/posts", { query: filter?.tag ? { tag: filter.tag } : {} })) as CmsPost[]
          return { entries: items.map((item) => entryOf(item, false)), cacheHint: { tags: ["posts"], maxAge: 3600 } }
        },
        async loadEntry(filter: { id: string }) {
          const item = (await $fetch(`/api/cms/posts/${filter.id}`)) as CmsPost | null
          return item ? entryOf(item, true) : undefined
        },
      },
      schema: post,
    }),
  },
})
