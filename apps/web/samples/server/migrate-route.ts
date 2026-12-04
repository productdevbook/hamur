import { createError, defineHandler, getQuery, getRouterParam, setResponseStatus, useRuntimeConfig } from "hamur/server"

export const getPost = defineHandler({
  route: "/api/posts/:id",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const { draft } = getQuery(event)
    const id = getRouterParam(event, "id")
    if (!id) throw createError({ status: 400, message: "id is required" })
    setResponseStatus(event, 200)
    return { id, draft: draft === "1", site: useRuntimeConfig(event).public }
  },
})
