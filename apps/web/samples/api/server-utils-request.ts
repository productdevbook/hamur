import {
  defineHandler,
  getQuery,
  getRequestIP,
  getRequestURL,
  getRouterParam,
  getRouterParams,
  getValidatedQuery,
} from "hamur/server"

export const getItem = defineHandler({
  route: "/api/items/:id",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const page = await getValidatedQuery(event, (value) => Number((value as { page?: string }).page ?? 1))
    return {
      query: getQuery(event),
      page,
      id: getRouterParam(event, "id"),
      params: getRouterParams(event),
      ip: getRequestIP(event, { xForwardedFor: true }),
      host: getRequestURL(event).host,
    }
  },
})
