export default {
  framework: "html",
  preset: "bun",
  server: { graphql: { introspection: true, cost: { "Query.posts": 10, Post: 1 } } },
}
