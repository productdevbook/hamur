import { createError, defineHandler } from "hamur/server"

export const apiTeapot = defineHandler({
  route: "/api/teapot",
  method: "*",
  raw: true,
  handler() {
    throw createError({ status: 418, message: "Short and stout", data: { tea: true } })
  },
})
