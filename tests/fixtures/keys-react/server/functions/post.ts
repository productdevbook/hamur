import { defineHandler } from "hamur/server"

export const getPost = defineHandler({
  method: "GET",
  handler: (input: { id: number }) => ({ id: input.id, title: "Hello" }),
})
