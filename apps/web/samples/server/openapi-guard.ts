import { createError, defineMiddleware, getRequestHeader } from "hamur/server"

export const docsGuard = defineMiddleware(({ event }) => {
  if (new URL(event.request.url).pathname !== "/_hamur/openapi.json") return
  const token = process.env.DOCS_TOKEN
  if (!token || getRequestHeader(event, "authorization") !== `Bearer ${token}`) {
    throw createError({ status: 401, message: "Unauthorized" })
  }
})
