import { defineHandler, readValidatedBody, setResponseStatus } from "hamur/server"

export const createPost = defineHandler({
  route: "/api/posts",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const input = await readValidatedBody(event, (value) => {
      const { title } = value as { title?: unknown }
      if (typeof title !== "string" || !title) throw new Error("title is required")
      return { title }
    })
    setResponseStatus(event, 201)
    return { id: crypto.randomUUID(), title: input.title }
  },
})
