import { useMenu } from "@hamur/cms/server"
import { defineHandler } from "hamur/server"

export const menu = defineHandler({
  route: "/api/menu",
  method: "GET",
  handler: (_, { event }) => useMenu(event, "main"),
})
