import { defineResolvers } from "hamur/server"
import { posts } from "../utils/data.ts"

export default defineResolvers({
  Query: {
    posts: (_parent, { first }) => posts.slice(0, first ?? 10),
    post: (_parent, { id }) => posts.find((post) => post.id === id) ?? null,
  },
})
