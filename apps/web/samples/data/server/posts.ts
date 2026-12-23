import { createError, defineHandler } from "hamur/server"

export function loadPost(id: string) {
  if (!id) throw createError({ status: 400, message: "id is required" })
  return { id, title: `Post ${id}` }
}

export const getPost = defineHandler({
  route: "/api/posts/:id",
  method: "GET",
  handler: ({ id }: { id: string }) => loadPost(id),
})
