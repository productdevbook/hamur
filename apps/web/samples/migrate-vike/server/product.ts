import { createError, defineHandler, std } from "hamur/server"

const products = new Map([["1", { id: "1", name: "Lamp" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

export const listProductParams = defineHandler({
  method: "GET",
  handler: () => [...products.keys()].map((id) => ({ id })),
})

export const getProduct = defineHandler({
  method: "GET",
  input: idInput,
  handler({ id }) {
    const product = products.get(id)
    if (!product) throw createError({ status: 404, message: "Product not found" })
    return product
  },
})
