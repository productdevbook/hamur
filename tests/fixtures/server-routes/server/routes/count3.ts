import { setCookie, defineHandler } from "hamur/server"

let count = 0

export const count3 = defineHandler({
  route: "/count3",
  method: "*",
  raw: true,
  handler(_, { event }) {
    setCookie(event, "n", String(++count))
    return { count }
  },
})
