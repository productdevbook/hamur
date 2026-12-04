interface Post {
  id: string
  title: unknown
  published: string
  updated: string
  tags: string[]
  body?: string
}

export const posts: Post[] = [
  {
    id: "hello",
    title: "Hello",
    published: "2026-11-01",
    updated: "2026-11-02T10:00:00.000Z",
    tags: ["intro"],
    body: "# Hello\n\nThe first post.",
  },
  { id: "world", title: "World", published: "2026-11-03", updated: "2026-11-04T10:00:00.000Z", tags: [] },
]

/** Reachable by id only, so the collection stays valid. */
export const broken: Post = {
  id: "broken",
  title: 42,
  published: "2026-11-05",
  updated: "2026-11-05T10:00:00.000Z",
  tags: [],
}
