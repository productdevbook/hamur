import { useDatabase } from "@hamur/db/server"
import { defineListener } from "hamur/server"

export default defineListener({
  on: "polar.order.paid",
  async run({ order, product, customer }) {
    if (product !== "handbook") return
    await useDatabase().run`
      insert into parcels (order_id, customer) values (${order}, ${customer}) on conflict (order_id) do nothing
    `
  },
})
