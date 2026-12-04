import { refreshContent } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const liveRefresh = defineHandler({
  route: "/api/webhooks/cms",
  method: "POST",
  raw: true,
  handler: async () => {
    await refreshContent({ collections: ["posts"] })
    return new Response(null, { status: 204 })
  },
})
