import { defineHandler } from "hamur/server"
import { posts } from "./utils/posts.ts"

export const listPostParams = defineHandler({
  method: "GET",
  handler: () => [...posts.keys()].map((id) => ({ id })),
})
