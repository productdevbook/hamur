import { forbidden, notFound, unauthorized } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const products = new Map([["1", { title: "Tea", public: true }]])

export const getItem = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  handler({ id }, { event }) {
    const product = products.get(id)
    if (!product) notFound(`No product ${id}`)
    if (!event.request.headers.get("authorization")) unauthorized()
    if (!product.public) forbidden()
    return product
  },
})
