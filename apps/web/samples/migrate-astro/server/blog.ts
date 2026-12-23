import { redirect } from "hamur/app"
import { createError, defineHandler, std } from "hamur/server"

const posts = new Map([["hello", { id: "hello", title: "Hello" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

export const listPostParams = defineHandler({
  method: "GET",
  handler: () => [...posts.keys()].map((id) => ({ id })),
})

export const getPost = defineHandler({
  method: "GET",
  input: idInput,
  handler({ id }) {
    if (id === "old") throw redirect("/blog/hello", 301)
    const post = posts.get(id)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})
