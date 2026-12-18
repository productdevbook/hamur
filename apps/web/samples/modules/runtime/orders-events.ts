import { defineAppEvents } from "hamur/server"
import { object } from "../../data/events-schema.ts"

export default defineAppEvents({
  "orders.shipped": object<{ orderId: string }>({ orderId: "string" }),
})
