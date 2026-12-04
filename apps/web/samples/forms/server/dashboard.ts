import { defineHandler } from "hamur/server"
import { requireUser } from "./utils/auth.ts"
import { schema } from "./utils/schema.ts"

const orders = [
  { id: 1, total: 12 },
  { id: 2, total: 30 },
]

const owner = schema<{ owner: string }>(
  { type: "object", properties: { owner: { type: "string" } }, required: ["owner"] },
  (value) => {
    const name = (value as { owner?: unknown } | undefined)?.owner
    return typeof name === "string" && name
      ? { value: { owner: name } }
      : { issues: [{ message: "An owner is required", path: ["owner"] }] }
  },
)

export const getAccount = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    return { name: await requireUser(event) }
  },
})

export const listOrders = defineHandler({
  method: "GET",
  input: owner,
  async handler(_input, { event }) {
    await requireUser(event)
    return orders
  },
})

export const getDashboard = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    const name = await requireUser(event)
    return { account: { name }, orders }
  },
})
