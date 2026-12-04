import { defineContentConfig, defineLiveCollection } from "@hamur/content"

interface Post {
  id: string
  title: string
}

export default defineContentConfig({
  collections: {
    posts: defineLiveCollection({
      loader: {
        name: "cms",
        async loadCollection(filter?: { tag?: string }) {
          const query = filter?.tag ? `?tag=${encodeURIComponent(filter.tag)}` : ""
          const items = (await (await fetch(`https://cms.example.com/posts${query}`)).json()) as Post[]
          return {
            entries: items.map((item) => ({ id: item.id, data: item })),
            cacheHint: { tags: ["posts"], maxAge: 300 },
          }
        },
        async loadEntry(filter: { id: string }) {
          const response = await fetch(`https://cms.example.com/posts/${filter.id}`)
          if (!response.ok) return undefined
          const item = (await response.json()) as Post
          return { id: item.id, data: item }
        },
      },
    }),
  },
})
