import { defineAppEvents } from "hamur/server"
import * as v from "valibot"

export default defineAppEvents({
  "user.registered": v.object({ userId: v.string() }),
  "order.paid": v.object({ orderId: v.string(), total: v.pipe(v.number(), v.minValue(0)) }),
})
