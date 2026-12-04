import { createError, defineHandler } from "hamur/server"
import { schema } from "../../migrate-next/server/schema.ts"

const posts = new Map([["1", { id: "1", title: "Hello" }]])

const idInput = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id
      ? { value: { id } }
      : { issues: [{ message: "An id is required", path: ["id"] }] }
  },
)

const titleInput = schema<{ title: string }>(
  { type: "object", properties: { title: { type: "string" } }, required: ["title"] },
  (value) => {
    const title = (value as { title?: unknown } | undefined)?.title
    return typeof title === "string" && title.trim()
      ? { value: { title: title.trim() } }
      : { issues: [{ message: "A title is required", path: ["title"] }] }
  },
)

export const getPost = defineHandler({
  method: "GET",
  input: idInput,
  handler({ id }) {
    const post = posts.get(id)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})

export const addPost = defineHandler({
  input: titleInput,
  handler({ title }, { event }) {
    if (!event.context.user) throw createError({ status: 401, message: "Log in first" })
    const post = { id: String(posts.size + 1), title }
    posts.set(post.id, post)
    return post
  },
})

export const health = defineHandler({
  route: "/api/health",
  method: "GET",
  raw: true,
  handler: () => Response.json({ ok: true }),
})
