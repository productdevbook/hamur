import { getProducts, startCheckout } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const listProducts = defineHandler({ method: "GET", handler: () => getProducts() })

export const buyPro = defineHandler({
  method: "POST",
  handler: (_, { event }) => startCheckout(event, "pro-monthly"),
})

export const buyHandbook = defineHandler({
  method: "POST",
  handler: (_, { event }) => startCheckout(event, "handbook"),
})
