import { defineHandler } from "hamur/server"
export const robotsTxt = defineHandler({
  route: "/robots.txt",
  method: "*",
  raw: true,
  handler() {
    return "route robots"
  },
})
