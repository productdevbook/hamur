import { defineMiddleware, rateLimit } from "hamur/server"

export const limitApi = defineMiddleware({ server: rateLimit({ limit: 100, window: 60 }) })
