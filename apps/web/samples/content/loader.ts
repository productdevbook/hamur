import { defineCollection, defineContentConfig, type ContentLoader } from "@hamur/content"

interface Release {
  id: string
  name: string
  notes: string
}

const releases: ContentLoader = {
  name: "releases",
  async load({ store, meta, digest }) {
    const items = (await (await fetch("https://api.example.com/releases")).json()) as Release[]
    for (const key of store.keys()) if (!items.some((item) => item.id === key)) store.delete(key)
    for (const item of items) {
      store.set({
        id: item.id,
        path: `/releases/${item.id}`,
        data: { name: item.name },
        body: `# ${item.name}\n\n${item.notes}`,
        digest: digest(item.notes),
      })
    }
    meta.set("fetched", new Date().toISOString())
  },
}

export default defineContentConfig({
  collections: { releases: defineCollection({ type: "page", loader: releases }) },
})
