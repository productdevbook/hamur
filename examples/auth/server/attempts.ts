import { defineMiddleware, getRequestIP, rateLimit } from "hamur/server"
import { normalizeEmail } from "./users.ts"

export const attempts = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 60,
    key: ({ event, input }) =>
      `${getRequestIP(event) ?? "unknown"}|${normalizeEmail(String((input as { email?: unknown } | undefined)?.email ?? ""))}`,
  }),
})
