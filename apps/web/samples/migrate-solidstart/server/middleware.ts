import { defineMiddleware, useSession } from "hamur/server"

export const onRequest = defineMiddleware(async ({ event }) => {
  const { data } = await useSession<{ user?: string }>(event)
  event.context.user = data.user ?? null
})

export const onBeforeResponse = defineMiddleware(async ({ event, next }) => {
  const answer = await next()
  event.response.headers.set("x-served-by", "hamur")
  return answer
})
