import { createError, defineErrorHandler, defineRenderHandler } from "hamur/server"

class NotFoundError extends Error {}

export const errors = defineErrorHandler((error, event, { masked, next }) => {
  if (error instanceof NotFoundError) return next(createError({ status: 404 }))
  if (!event.url.pathname.startsWith("/api/")) return
  return Response.json(
    { type: "about:blank", title: masked.message, status: masked.status },
    { status: masked.status, headers: { "content-type": "application/problem+json" } },
  )
})

export const pages = defineRenderHandler(async (_event, { render }) => {
  const response = await render()
  response.headers.set("x-rendered-by", "hamur")
  return response
})
