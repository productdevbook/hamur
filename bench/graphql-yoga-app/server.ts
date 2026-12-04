import { readFileSync } from "node:fs"
import { createSchema, createYoga } from "graphql-yoga"
import { posts } from "./data.ts"

const yoga = createYoga({
  schema: createSchema({
    typeDefs: readFileSync(new URL("./schema.graphql", import.meta.url), "utf8"),
    resolvers: {
      Query: {
        posts: (_parent: unknown, { first }: { first?: number | null }) => posts.slice(0, first ?? 10),
        post: (_parent: unknown, { id }: { id: string }) => posts.find((post) => post.id === id) ?? null,
      },
    },
  }),
  graphqlEndpoint: "/api/graphql",
  graphiql: false,
  logging: false,
})

Bun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST ?? "127.0.0.1", fetch: yoga })
