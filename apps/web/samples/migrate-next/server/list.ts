import { defineHandler } from "hamur/server"

export const listPosts = defineHandler({
  method: "GET",
  handler: () => [{ slug: "hello", title: "Hello" }],
})
