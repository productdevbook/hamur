import { createError, defineHandler, refresh } from "hamur/server"
import { comments, posts } from "./utils/posts.ts"
import { idInput, schema } from "./utils/schema.ts"

export const listPosts = defineHandler({
  method: "GET",
  handler: () => [...posts.values()],
})

export const getPost = defineHandler({
  method: "GET",
  route: "/api/posts/:id",
  input: idInput,
  handler({ id }) {
    const post = posts.get(id)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})

export const getComments = defineHandler({
  method: "GET",
  route: "/api/posts/:id/comments",
  input: idInput,
  handler: ({ id }) => comments.get(id) ?? [],
})

const rename = schema<{ id: string; title: string }>(
  {
    type: "object",
    properties: { id: { type: "string" }, title: { type: "string", minLength: 1 } },
    required: ["id", "title"],
  },
  (value) => {
    const { id, title } = value as { id?: unknown; title?: unknown }
    if (typeof id !== "string" || typeof title !== "string" || !title)
      return { issues: [{ message: "A title is required", path: ["title"] }] }
    return { value: { id, title } }
  },
)

export const renamePost = defineHandler({
  input: rename,
  async handler({ id, title }, { event }) {
    const post = posts.get(id)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    posts.set(id, { ...post, title })
    await refresh(event, getPost, { id })
    return { id, title }
  },
})
