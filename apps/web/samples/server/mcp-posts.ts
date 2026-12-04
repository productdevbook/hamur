import { defineHandler, notFound } from "hamur/server"
import { schema } from "./mcp-schema.ts"

const posts = [{ id: "1", title: "Hello", region: "eu" }]

const search = schema<{ query: string; region: string }>(
  {
    type: "object",
    properties: {
      query: { type: "string", description: "Words to look for" },
      region: { type: "string", "x-mcp-header": "Region" },
    },
    required: ["query", "region"],
  },
  (value) => {
    const { query, region } = (value ?? {}) as { query?: unknown; region?: unknown }
    if (typeof query !== "string") return { issues: [{ message: "Expected a string", path: ["query"] }] }
    if (typeof region !== "string") return { issues: [{ message: "Expected a string", path: ["region"] }] }
    return { value: { query, region } }
  },
)

export const searchPosts = defineHandler({
  method: "GET",
  meta: { summary: "Search posts", description: "Full-text search over the published posts of one region" },
  input: search,
  handler: ({ query, region }) => posts.filter((post) => post.region === region && post.title.includes(query)),
})

const byId = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const { id } = (value ?? {}) as { id?: unknown }
    return typeof id === "string" ? { value: { id } } : { issues: [{ message: "Expected a string", path: ["id"] }] }
  },
)

export const deletePost = defineHandler({
  meta: { description: "Deletes one post" },
  input: byId,
  handler: ({ id }) => {
    const at = posts.findIndex((post) => post.id === id)
    if (at === -1) notFound()
    posts.splice(at, 1)
    return `Deleted post ${id}`
  },
})

export const getPost = defineHandler({
  meta: { summary: "Post", description: "One post as JSON" },
  input: byId,
  handler: ({ id }) => posts.find((post) => post.id === id) ?? notFound(),
})

export const reviewPost = defineHandler({
  meta: { description: "Ask for a review of a draft" },
  input: byId,
  handler: ({ id }) => "Review the post " + id + " for tone and facts.",
})
