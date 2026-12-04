import { createError, defineResolvers, defineScalar } from "hamur/server"
import { rows } from "./models.ts"

export default defineResolvers({
  Query: {
    post: (_parent, { ref }) =>
      rows.find((row) => ("id" in ref && ref.id !== undefined ? row.id === ref.id : row.title === ref.slug)) ?? null,
    posts: (_parent, { first, status }) => rows.filter((row) => !status || row.status === status).slice(0, first ?? 10),
    search: (_parent, { text }) => rows.filter((row) => row.title.includes(text)),
    node: (_parent, { id }) => rows.find((row) => row.id === id) ?? { __typename: "User" as const, id, name: "Ada" },
  },
  Mutation: {
    async renamePost(_parent, { input }, { user, event }) {
      if (!user || !event.request) throw createError({ status: 401, message: "Sign in first" })
      const row = rows.find((item) => item.id === input.id)!
      row.title = input.note ? `${input.title} (${input.note})` : input.title
      return row
    },
  },
  Post: {
    author: (post, _args, { user }) => ({ id: post.authorId, name: user?.name ?? "Unknown" }),
    publishedAt: (post) => post.publishedAt,
  },
  Subscription: {
    postRenamed: {
      subscribe: async function* (_parent, { id }) {
        yield { postRenamed: rows.find((row) => row.id === id)! }
      },
    },
    count: {
      subscribe: async function* () {
        yield 1
      },
      resolve: (event: number) => event * 2,
    },
  },
  Node: { __resolveType: (value) => ("authorId" in value ? "Post" : "User") },
  SearchResult: { __resolveType: () => "Post" },
  DateTime: defineScalar({
    serialize: (value: Date) => value.toISOString(),
    parseValue: (value) => new Date(String(value)),
  }),
})
