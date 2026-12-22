import { defineHandler } from "hamur/server"

export const listPosts = defineHandler({
  method: "GET",
  handler: () => [{ id: "hello", title: "Hello" }],
})
