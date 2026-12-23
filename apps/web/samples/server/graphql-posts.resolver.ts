import { GraphQLError, createError, defineResolvers, defineScalar, getRequestHeader } from "hamur/server"
import type { PostRow } from "./graphql-models.ts"

const posts = new Map<string, PostRow>([
  ["1", { id: "1", title: "Hello", authorId: "7", publishedAt: new Date("2026-10-01") }],
])

export default defineResolvers({
  Query: {
    post: (_parent, { id }) => posts.get(id) ?? null,
    posts: (_parent, { first }) => [...posts.values()].slice(0, first ?? 10),
    viewer: (_parent, _args, { viewer }) => viewer,
  },
  Mutation: {
    renamePost: (_parent, { input }, { event }) => {
      if (!getRequestHeader(event, "authorization")) throw createError({ status: 401, message: "Sign in first" })
      const post = posts.get(input.id)
      if (!post) throw new GraphQLError("No such post", { extensions: { code: "NOT_FOUND" } })
      post.title = input.title
      return post
    },
  },
  Subscription: {
    postAdded: {
      async *subscribe(_parent, { authorId }) {
        for (const post of posts.values()) {
          if (authorId == null || post.authorId === authorId) yield { postAdded: post }
        }
      },
    },
  },
  Post: {
    author: (post) => ({ id: post.authorId, name: `User ${post.authorId}` }),
  },
  DateTime: defineScalar({
    serialize: (value: Date) => value.toISOString(),
    parseValue: (value) => new Date(String(value)),
  }),
})
