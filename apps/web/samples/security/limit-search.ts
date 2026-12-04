import { defineMiddleware, getRequestFingerprint, rateLimit } from "hamur/server"

export const limitSearch = defineMiddleware({
  server: rateLimit({ limit: 10, window: 10, key: ({ event }) => getRequestFingerprint(event, { userAgent: true }) }),
})
