import { createError, defineHandler } from "hamur/server"

const posts = new Map([["hello", { title: "Hello", body: "First post" }]])

export const getPost = defineHandler({
  route: "/api/posts/:slug",
  method: "GET",
  handler({ slug }: { slug: string }) {
    const post = posts.get(slug)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})
