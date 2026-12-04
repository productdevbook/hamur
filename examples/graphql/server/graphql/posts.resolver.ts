import { GraphQLError, createError, defineResolvers, getRequestHeader } from "hamur/server"
import type { PostRow } from "./models.ts"

const authors = new Map([
  ["1", "Ada"],
  ["2", "Grace"],
])
const posts = new Map<string, PostRow>([
  ["1", { id: "1", title: "Hello GraphQL", authorId: "1" }],
  ["2", { id: "2", title: "Typed resolvers", authorId: "2" }],
])

export default defineResolvers({
  Query: {
    posts: (_parent, { first }) => [...posts.values()].slice(0, first ?? 10),
    post: (_parent, { id }) => posts.get(id) ?? null,
  },
  Mutation: {
    renamePost: (_parent, { id, title }, { event }) => {
      if (!getRequestHeader(event, "authorization")) throw createError({ status: 401, message: "Sign in first" })
      const post = posts.get(id)
      if (!post) throw new GraphQLError("No such post", { extensions: { code: "NOT_FOUND" } })
      post.title = title
      return post
    },
  },
  Post: {
    author: (post) => ({ id: post.authorId, name: authors.get(post.authorId) ?? "Unknown" }),
  },
})
