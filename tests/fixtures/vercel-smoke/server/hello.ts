import { defineHandler } from "hamur/server"

export const getHello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  handler() {
    return { hello: "vercel" }
  },
})

export const getLongStatus = defineHandler({
  route: "/api/long/status",
  method: "GET",
  raw: true,
  handler() {
    return { long: "vercel" }
  },
})
