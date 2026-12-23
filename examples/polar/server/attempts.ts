import { defineMiddleware, getRequestFingerprint, rateLimit } from "hamur/server"

export const attempts = defineMiddleware({
  server: rateLimit({ limit: 5, window: 60, key: ({ event }) => getRequestFingerprint(event) }),
})
