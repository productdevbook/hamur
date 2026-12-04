import { defineMiddleware, handleCors } from "hamur/server"

export const cors = defineMiddleware(({ event }) =>
  handleCors(event, {
    origin: ["https://app.example.com"],
    methods: ["GET", "POST"],
    credentials: true,
    maxAge: 600,
  }),
)
