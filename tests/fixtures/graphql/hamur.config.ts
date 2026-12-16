import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  server: { graphql: { introspection: true, cost: { "Query.posts": 10, Post: 1 } } },
}))
