import { defineAppEvents, std } from "hamur/server"

export default defineAppEvents({
  "orders.shipped": std.object({ orderId: std.string() }),
})
