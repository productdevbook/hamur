import { createError, defineHandler } from "hamur/server"
import { broken, posts } from "./cms-data.ts"

export const cmsPost = defineHandler({
  route: "/api/cms/posts/:id",
  method: "GET",
  handler: (input: { id: string }) => {
    if (input.id === "down") throw createError({ status: 503, message: "CMS is down" })
    return (input.id === broken.id ? broken : posts.find((post) => post.id === input.id)) ?? null
  },
})
