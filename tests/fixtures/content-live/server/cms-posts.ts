import { defineHandler } from "hamur/server"
import { posts } from "./cms-data.ts"

export const cmsPosts = defineHandler({
  route: "/api/cms/posts",
  method: "GET",
  handler: (input: { tag?: string }) => (input.tag ? posts.filter((post) => post.tags.includes(input.tag!)) : posts),
})
