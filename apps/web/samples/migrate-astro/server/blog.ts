import { redirect } from "hamur/app"
import { createError, defineHandler } from "hamur/server"
import { schema } from "../../migrate-next/server/schema.ts"

const posts = new Map([["hello", { id: "hello", title: "Hello" }]])

const idInput = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id
      ? { value: { id } }
      : { issues: [{ message: "An id is required", path: ["id"] }] }
  },
)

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
