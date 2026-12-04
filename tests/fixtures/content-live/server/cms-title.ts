import { defineHandler } from "hamur/server"
import { posts } from "./cms-data.ts"

export const cmsTitle = defineHandler({
  route: "/api/cms/title",
  method: "POST",
  handler: (input: { title: string }) => {
    posts[0]!.title = input.title
    return { title: input.title }
  },
})
