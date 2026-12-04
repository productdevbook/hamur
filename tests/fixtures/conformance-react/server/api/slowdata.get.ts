import { defineHandler } from "hamur/server"

export const getApiSlowdata = defineHandler({
  route: "/api/slowdata",
  method: "GET",
  raw: true,
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 900))
    return { v: "slow-ok" }
  },
})
