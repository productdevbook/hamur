import { defineHandler, prerenderRoutes } from "hamur/server"

export const hiddenList = defineHandler({
  route: "/hidden-list.json",
  method: "GET",
  handler(_, { event }) {
    prerenderRoutes(event, "/hidden/1", "/hidden/2")
    return ["/hidden/1", "/hidden/2"]
  },
})
