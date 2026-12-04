import { defineHandler, useRuntimeConfig } from "hamur/server"

export const getSite = defineHandler({
  route: "/api/site",
  method: "GET",
  raw: true,
  handler: (_, { event }) => ({ site: (useRuntimeConfig(event).public as { site?: string }).site }),
})
