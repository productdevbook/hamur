import { getLiveCollection } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const livePosts = defineHandler({
  route: "/api/live/posts",
  method: "GET",
  handler: async (input: { tag?: string }) => {
    const { entries, error, cacheHint } = await getLiveCollection("posts", input.tag ? { tag: input.tag } : undefined)
    return { entries, error: error?.message, cacheHint }
  },
})
