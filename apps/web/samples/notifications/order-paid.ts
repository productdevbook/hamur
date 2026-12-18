import { defineNotification, type Notification } from "@hamur/notifications/server"
import * as v from "valibot"

export default defineNotification({
  input: v.object({ orderId: v.string(), total: v.number() }),
  webhook: ({ orderId, total }) => ({ type: "order.paid", orderId, total }),
}) as Notification<{ orderId: string; total: number }>
