import { defineAppEvents } from "hamur/server"
import { object } from "./events-schema.ts"

export default defineAppEvents({
  "user.registered": object<{ userId: string }>({ userId: "string" }),
  "order.paid": object<{ orderId: string; total: number }>({ orderId: "string", total: "number" }),
})
