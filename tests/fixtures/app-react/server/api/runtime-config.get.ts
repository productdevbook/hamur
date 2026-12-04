import { useRuntimeConfig, defineHandler } from "hamur/server"

export const getApiRuntimeConfig = defineHandler({
  route: "/api/runtime-config",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const config = useRuntimeConfig(event)
    return { secret: config.apiSecret, apiBase: config.public.apiBase }
  },
})
