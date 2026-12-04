import { redirect } from "hamur/app"
import { createError, defineHandler } from "hamur/server"
import { schema } from "../../migrate-next/server/schema.ts"

const posts = new Map([["hello", { slug: "hello", title: "Hello" }]])

const slugInput = schema<{ slug: string }>(
  { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] },
  (value) => {
    const slug = (value as { slug?: unknown } | undefined)?.slug
    return typeof slug === "string" && slug
      ? { value: { slug } }
      : { issues: [{ message: "A slug is required", path: ["slug"] }] }
  },
)

export const getPost = defineHandler({
  method: "GET",
  input: slugInput,
  handler({ slug }) {
    const post = posts.get(slug)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})

export const removePost = defineHandler({
  input: slugInput,
  handler({ slug }, { event }) {
    if (!event.context.user) throw createError({ status: 401, message: "Log in first" })
    posts.delete(slug)
    return redirect("/posts")
  },
})

export const feed = defineHandler({
  route: "/api/feed",
  method: "GET",
  raw: true,
  handler: () => Response.json([...posts.values()]),
})
