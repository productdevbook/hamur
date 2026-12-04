import { defineErrorHandler, defineRenderHandler } from "hamur/server"

export const layerErrors = defineErrorHandler(async (_error, event, { next }) => {
  if (event.url.pathname.startsWith("/api/")) return
  const answer = await next()
  answer.headers.set("x-layer-error", "base")
  return answer
})

export const layerPages = defineRenderHandler(async (_event, { render }) => {
  const response = await render()
  response.headers.set("x-layer-render", response.headers.get("x-rendered-by") ?? "inside")
  return response
})
