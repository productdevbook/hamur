import { defineHandler } from "hamur/server"
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

export const searchPosts = defineHandler({
  method: "GET",
  meta: { summary: "Search posts", description: "Full-text search over the published posts" },
  input: toStandardJsonSchema(v.object({ query: v.pipe(v.string(), v.description("Words to look for")) })),
  handler: ({ query }) => [{ id: "1", title: `Result for ${query}` }],
})

export const mcp = defineHandler({
  route: "/mcp",
  mcp: { tools: { searchPosts } },
})
