import { defineHandler } from "hamur/server"

export const getForecast = defineHandler({
  route: "/api/forecast",
  method: "GET",
  handler: () => ({ summary: "sunny" }),
})
