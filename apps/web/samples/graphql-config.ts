import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    graphql: {
      path: "/api/graphql",
      maskErrors: true,
      limits: { depth: 8, cost: 1000, aliases: 20, listSize: 20 },
      cost: { "Query.posts": 5, "Post.author": 2 },
    },
  },
}))
