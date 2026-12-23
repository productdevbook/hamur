import { defineHandler } from "hamur/server"
import { notFound } from "hamur/app"

export const loadShopId = defineHandler({
  method: "GET",
  handler: () => notFound(),
})
