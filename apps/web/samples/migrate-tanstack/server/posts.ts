import { createError, defineHandler, std } from "hamur/server"

const posts = new Map([["hello", { id: "hello", title: "Hello", body: "First post" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

const newPost = std.object({ id: std.string({ min: 1 }), title: std.string({ min: 1 }) })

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
