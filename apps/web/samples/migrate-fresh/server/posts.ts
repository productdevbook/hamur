import { redirect } from "hamur/app"
import { createError, defineHandler, std } from "hamur/server"

const posts = new Map([["hello", { id: "hello", title: "Hello" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

export const getPost = defineHandler({
  method: "GET",
  input: idInput,
  handler({ id }) {
    const post = posts.get(id)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})

export const removePost = defineHandler({
  input: idInput,
  handler({ id }, { event }) {
    if (!event.context.user) throw createError({ status: 401, message: "Log in first" })
    posts.delete(id)
    return redirect("/posts")
  },
})

export const feed = defineHandler({
  route: "/api/feed",
  method: "GET",
  raw: true,
  handler: () => Response.json([...posts.values()]),
})
