import { FEED_TOKEN } from "#hamur/env/private"
import { defineHandler, defineServer, requireBearerToken } from "hamur/server"
import { metricsAuth } from "./metrics-auth.ts"

export const feed = defineHandler({
  route: "/api/feed",
  method: "GET",
  async handler(_, { event }) {
    await requireBearerToken(event, { token: FEED_TOKEN })
    return { items: [] }
  },
})

export default defineServer({ middleware: [{ route: "/metrics", handler: metricsAuth }] })
