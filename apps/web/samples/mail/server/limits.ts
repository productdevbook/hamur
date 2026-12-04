import { defineMiddleware, rateLimit } from "hamur/server"

export const byIp = defineMiddleware({ server: rateLimit({ limit: 5, window: 60, key: "ip" }) })

export const byAddress = defineMiddleware({
  server: rateLimit({
    limit: 3,
    window: 3600,
    key: ({ input }) =>
      String((input as { email?: unknown } | undefined)?.email ?? "")
        .trim()
        .toLowerCase()
        .slice(0, 254),
  }),
})
