import { defineHandler } from "hamur/server"

export const getApiK52 = defineHandler({
  route: "/api/k52",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    event.log.info("k52 route")
    return { k52: "ok" }
  },
})
