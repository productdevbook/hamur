import { createError, defineHandler, std } from "hamur/server"

const posts = new Map([["1", { id: "1", title: "Hello" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

const titleInput = std.object({ title: std.string({ min: 1 }) })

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
