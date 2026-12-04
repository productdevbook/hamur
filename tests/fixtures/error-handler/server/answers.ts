import { createError, defineErrorHandler, defineRenderHandler } from "hamur/server"
import { GoneError } from "../lib/gone.ts"

export const errors = defineErrorHandler((error, event, { masked, next }) => {
  if (error instanceof GoneError) return next(createError({ status: 404 }))
  if (event.url.pathname === "/api/throws") throw new Error("app handler broke")
  if (!event.url.pathname.startsWith("/api/")) return
  return Response.json(
    { type: "about:blank", title: masked.message, status: masked.status },
    { status: masked.status, headers: { "content-type": "application/problem+json" } },
  )
})

export const pages = defineRenderHandler(async (event, { render }) => {
  const response = await render()
  if (event.url.pathname === "/twice")
    response.headers.set(
      "x-twice",
      await render().then(
        () => "answered",
        (error: Error) => error.message,
      ),
    )
  response.headers.set("x-rendered-by", "hamur")
  return response
})
