import { getOrders } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const orders = defineHandler({
  method: "GET",
  handler: (_, { event }) => getOrders(event, { perPage: 10 }),
})
