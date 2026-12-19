import { defineMiddleware, getRequestIP, rateLimit } from "hamur/server"

export const attempts = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 60,
    key: ({ event, input }) =>
      `${getRequestIP(event) ?? "unknown"}|${String((input as { email?: unknown } | undefined)?.email ?? "").toLowerCase()}`,
  }),
})
