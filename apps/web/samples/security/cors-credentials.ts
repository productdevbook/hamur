import { defineMiddleware, handleCors } from "hamur/server"

export const cors = defineMiddleware(({ event }) =>
  handleCors(event, {
    origin: [/^https:\/\/[a-z0-9-]+\.example\.com$/],
    credentials: true,
    exposeHeaders: ["x-session"],
    maxAge: 600,
  }),
)
