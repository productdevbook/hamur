import { defineMiddleware, getCookie } from "hamur/server"

export const onRequest = defineMiddleware(({ event }) => {
  event.context.user = getCookie(event, "session") ?? null
})

export const onBeforeResponse = defineMiddleware(async ({ event, next }) => {
  const answer = await next()
  event.response.headers.set("x-served-by", "hamur")
  return answer
})
