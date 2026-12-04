import { defineHandler, setHeader } from "hamur/server"

export const robots = defineHandler({
  route: "/robots.txt",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    setHeader(event, "content-type", "text/plain; charset=utf-8")
    return "User-agent: *\nAllow: /\n"
  },
})
