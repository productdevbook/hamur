import { createError, defineHandler, getRouterParam } from "hamur/server"

const posts = new Map([["hello", { title: "Hello", body: "First post" }]])

export const getPost = defineHandler({
  route: "/api/posts/:slug",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const slug = getRouterParam(event, "slug") as string
    const post = posts.get(slug)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})
