import { getRouterParam, defineHandler } from "hamur/server"

export const getApiPostsId = defineHandler({
  route: "/api/posts/:id",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { id: getRouterParam(event, "id") ?? "", title: "Post" }
  },
})
