import { defineHandler } from "hamur/server"
import { listPosts } from "../shared/posts.ts"

export const getPosts = defineHandler({
  method: "GET",
  handler: () => listPosts(),
})
