import { createError, defineHandler } from "hamur/server"
import { deny } from "./deny.ts"
import { schema } from "./schema.ts"

const posts: Record<string, { id: string; title: string }> = {
  "1": { id: "1", title: "Hello" },
  "a b": { id: "a b", title: "Spaced" },
}

export const about = defineHandler({
  meta: { summary: "About", description: "What the fixture is" },
  handler: () => "A fixture for MCP resources.",
})

const byId = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const { id } = (value ?? {}) as { id?: unknown }
    if (typeof id !== "string" || id === "")
      return { issues: [{ message: "Expected a non-empty string", path: ["id"] }] }
    if (id === "x") return { issues: [{ message: "Reserved id", path: ["id"] }] }
    return { value: { id } }
  },
)

export const getPost = defineHandler({
  meta: { summary: "Post", description: "One post as JSON" },
  middleware: [deny],
  input: byId,
  handler: ({ id }) => {
    if (id === "boom") throw new Error('connect "postgres://app:s3cret@db"')
    if (id === "teapot") throw createError({ status: 418, message: "I am a teapot" })
    const post = posts[id]
    if (!post) throw createError({ status: 404 })
    return post
  },
})
