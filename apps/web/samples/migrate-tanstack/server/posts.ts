import { createError, defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

const posts = new Map([["hello", { id: "hello", title: "Hello", body: "First post" }]])

const idInput = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id
      ? { value: { id } }
      : { issues: [{ message: "An id is required", path: ["id"] }] }
  },
)

const newPost = schema<{ id: string; title: string }>(
  { type: "object", properties: { id: { type: "string" }, title: { type: "string" } }, required: ["id", "title"] },
  (value) => {
    const { id, title } = (value ?? {}) as { id?: unknown; title?: unknown }
    if (typeof id !== "string" || !id) return { issues: [{ message: "An id is required", path: ["id"] }] }
    return typeof title === "string" && title
      ? { value: { id, title } }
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

export const listPosts = defineHandler({
  method: "GET",
  handler: () => [...posts.values()],
})

export const createPost = defineHandler({
  input: newPost,
  handler({ id, title }) {
    const post = { id, title, body: "" }
    posts.set(id, post)
    return post
  },
})
