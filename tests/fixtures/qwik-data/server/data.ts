import { defineHandler } from "hamur/server"

let count = 0

export const getApiCount = defineHandler({
  route: "/api/count",
  method: "GET",
  raw: true,
  handler() {
    count += 1
    return { count }
  },
})

export const loadHome = defineHandler({
  method: "GET",
  handler() {
    return { greeting: "Hello from the loader" }
  },
})
