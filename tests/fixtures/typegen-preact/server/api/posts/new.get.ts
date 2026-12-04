import { defineHandler } from "hamur/server"
export const getApiPostsNew = defineHandler({
  route: "/api/posts/new",
  method: "GET",
  raw: true,
  handler() {
    return { draft: true }
  },
})
