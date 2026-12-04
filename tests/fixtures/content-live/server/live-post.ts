import { getLiveEntry } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const livePost = defineHandler({
  route: "/api/live/posts/:id",
  method: "GET",
  handler: async (input: { id: string }) => {
    const { entry, error, cacheHint } = await getLiveEntry("posts", { id: input.id })
    return { entry: entry ?? null, error: error?.message ?? null, cacheHint }
  },
})
