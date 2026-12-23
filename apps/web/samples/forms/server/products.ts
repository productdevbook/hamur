import { notFound } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const products = new Map([["lamp", { id: "lamp", name: "Lamp", price: 24 }]])
const byId = std.object({ id: std.string() })
const slow = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const listProductParams = defineHandler({
  method: "GET",
  handler: () => [...products.keys()].map((id) => ({ id })),
})

export const getProduct = defineHandler({
  method: "GET",
  input: byId,
  handler: ({ id }) => products.get(id) ?? notFound("No such product"),
})

export const getStock = defineHandler({
  method: "GET",
  input: byId,
  async handler() {
    await slow(300)
    return { left: 12 }
  },
})

export const getReviews = defineHandler({
  method: "GET",
  input: byId,
  async handler() {
    await slow(300)
    return ["Bright", "Sturdy"]
  },
})
