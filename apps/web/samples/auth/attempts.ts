import { defineMiddleware, getRequestFingerprint, rateLimit } from "hamur/server"
import { normalizeEmail } from "./users.ts"

export const attempts = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 60,
    key: async ({ event, input }) =>
      `${await getRequestFingerprint(event)}|${normalizeEmail(String((input as { email?: unknown } | undefined)?.email ?? ""))}`,
  }),
})
