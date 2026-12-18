import { queryCollection } from "@hamur/content/server"
import { defineHandler } from "hamur/server"

export const events = defineHandler({
  route: "/api/events",
  method: "GET",
  handler: (_, { event }) => queryCollection(event, "events").order("id", "ASC").limit(10).all(),
})
