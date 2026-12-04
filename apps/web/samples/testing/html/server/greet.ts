import { defineHandler, getQuery } from "hamur/server"

export const getGreet = defineHandler({
  route: "/api/greet",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const { name = "world" } = getQuery(event)
    return { hello: name, from: process.env.GREETING_SOURCE ?? "none" }
  },
})
