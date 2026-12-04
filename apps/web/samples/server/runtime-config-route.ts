import { defineHandler, useRuntimeConfig } from "hamur/server"

export const site = defineHandler({
  route: "/api/site",
  method: "GET",
  handler(_, { event }) {
    const config = useRuntimeConfig(event)
    return {
      signed: typeof config.apiSecret === "string" && config.apiSecret !== "",
      site: (config.public as { siteName?: string }).siteName,
    }
  },
})
