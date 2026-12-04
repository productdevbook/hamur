export interface PostRow {
  id: string
  authorId: string
  title: string
  body: string
  draft: boolean
  internalNotes: string
}

export interface AccountRow {
  id: string
  email: string
  name: string
  role: "admin" | "member"
  passwordHash: string
  apiToken: string
}

const posts = new Map<string, PostRow>()
const accounts = new Map<string, AccountRow>()

export const db = {
  posts: {
    get: async (id: string) => posts.get(id),
    byAuthor: async (authorId: string) => [...posts.values()].filter((row) => row.authorId === authorId),
  },
  accounts: { get: async (id: string) => accounts.get(id) },
}
