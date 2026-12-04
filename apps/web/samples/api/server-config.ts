import { defineHandler, useRuntimeConfig } from "hamur/server"

export const config = defineHandler({
  route: "/api/config",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const config = useRuntimeConfig(event)
    return { apiBase: (config.public as { apiBase?: string }).apiBase, hasSecret: typeof config.apiSecret === "string" }
  },
})
