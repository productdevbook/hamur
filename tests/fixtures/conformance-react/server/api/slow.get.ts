import { defineHandler } from "hamur/server"

export const getApiSlow = defineHandler({
  route: "/api/slow",
  method: "GET",
  raw: true,
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 300))
    return { v: "slow" }
  },
})
