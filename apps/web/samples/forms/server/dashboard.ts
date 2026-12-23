import { defineHandler } from "hamur/server"
import { requireUser } from "./utils/auth.ts"

const orders = [
  { id: 1, owner: "Ada", total: 12 },
  { id: 2, owner: "Grace", total: 30 },
]

export const getAccount = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    return { name: await requireUser(event) }
  },
})

export const listOrders = defineHandler({
  method: "GET",
  async handler() {
    const account = await getAccount()
    return orders.filter((order) => order.owner === account.name)
  },
})
