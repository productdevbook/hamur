import { defineRenderHandler, defineServer } from "hamur/server"
import { admin } from "./guard.ts"

export { getProduct, listProductParams } from "./product.ts"

export default defineServer({
  middleware: [{ route: "/admin/**", handler: admin }],
  render: defineRenderHandler(async (_event, { render }) => {
    const response = await render()
    response.headers.set("x-rendered-by", "hamur")
    return response
  }),
})
