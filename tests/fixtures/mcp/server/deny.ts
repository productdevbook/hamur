import { createError, defineMiddleware } from "hamur/server"

export const deny = defineMiddleware(({ event, next }) => {
  if (event.request.headers.get("x-deny") !== null) throw createError({ status: 403, message: "Posts are closed" })
  return next()
})

export const token = defineMiddleware(({ event, next }) => {
  if (event.request.headers.get("x-token") === "wrong") throw createError({ status: 401, message: "Bad token" })
  return next()
})

export const gate = defineMiddleware(({ event }) => {
  const asked = event.request.headers.get("x-gate")
  if (asked === "closed") throw createError({ status: 401 })
  if (asked === "token" && event.request.headers.get("authorization") === null) throw createError({ status: 401 })
  if (asked === "own")
    return new Response(null, { status: 401, headers: { "www-authenticate": 'Bearer error="invalid_token"' } })
})
