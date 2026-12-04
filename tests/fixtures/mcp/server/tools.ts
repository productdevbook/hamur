import { createError, defineHandler } from "hamur/server"
import { deny } from "./deny.ts"
import { schema } from "./schema.ts"

const queryInput = schema<{ region: string; query: string }>(
  {
    type: "object",
    properties: {
      region: { type: "string", description: "Where the query runs", "x-mcp-header": "Region" },
      query: { type: "string" },
    },
    required: ["region", "query"],
  },
  (value) => {
    const { region, query } = (value ?? {}) as { region?: unknown; query?: unknown }
    if (typeof region !== "string") return { issues: [{ message: "Expected a string", path: ["region"] }] }
    if (typeof query !== "string") return { issues: [{ message: "Expected a string", path: ["query"] }] }
    return { value: { region, query } }
  },
)

export const runQuery = defineHandler({
  meta: { summary: "Run a query", description: "Runs a query in one region" },
  input: queryInput,
  handler({ region, query }) {
    if (query === "missing") throw createError({ status: 404, message: "No such table" })
    if (query === "boom") throw new Error('connect "postgres://app:s3cret@db"')
    return `${region}: ${query}`
  },
})

const postsInput = schema<{ limit: number }>(
  { type: "object", properties: { limit: { type: "integer", maximum: 50 } }, required: ["limit"] },
  (value) => {
    const { limit } = (value ?? {}) as { limit?: unknown }
    if (typeof limit !== "number" || !Number.isInteger(limit))
      return { issues: [{ message: "Expected an integer", path: ["limit"] }] }
    if (limit > 50) return { issues: [{ message: "Number must be less than or equal to 50", path: ["limit"] }] }
    return { value: { limit } }
  },
)

const postsOutput = schema<Array<{ id: string; title: string }>>(
  {
    type: "array",
    items: {
      type: "object",
      properties: { id: { type: "string" }, title: { type: "string" } },
      required: ["id", "title"],
    },
  },
  (value) => ({ value: value as Array<{ id: string; title: string }> }),
)

export const listPosts = defineHandler({
  method: "GET",
  meta: { description: "Lists the newest posts" },
  middleware: [deny],
  input: postsInput,
  output: postsOutput,
  handler: ({ limit }) =>
    [
      { id: "1", title: "Hello" },
      { id: "2", title: "Again" },
    ].slice(0, limit),
})
