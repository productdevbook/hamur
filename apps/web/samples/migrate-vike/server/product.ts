import { createError, defineHandler } from "hamur/server"
import { schema } from "../../migrate-next/server/schema.ts"

const products = new Map([["1", { id: "1", name: "Lamp" }]])

const idInput = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id
      ? { value: { id } }
      : { issues: [{ message: "An id is required", path: ["id"] }] }
  },
)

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
