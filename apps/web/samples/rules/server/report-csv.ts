import { defineHandler, getRouterParam } from "hamur/server"

export const reportCsv = defineHandler({
  route: "/reports/:id/export",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const id = getRouterParam(event, "id") as string
    return new Response(`id,total\n${id},42\n`, { headers: { "content-type": "text/csv; charset=utf-8" } })
  },
})
