import { getLiveCollection, refreshContent } from "@hamur/content/server"
import { createError, defineHandler } from "hamur/server"

export const posts = defineHandler({
  route: "/api/posts",
  method: "GET",
  async handler() {
    const { entries, error } = await getLiveCollection("posts", { tag: "news" })
    if (error) throw createError({ status: 502, message: error.message })
    return entries.map((entry) => entry.data)
  },
})

export const cmsWebhook = defineHandler({
  route: "/api/webhooks/cms",
  method: "POST",
  raw: true,
  async handler() {
    await refreshContent({ collections: ["posts"] })
    return new Response(null, { status: 204 })
  },
})
