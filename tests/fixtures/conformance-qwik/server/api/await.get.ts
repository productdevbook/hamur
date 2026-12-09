import { defineHandler } from "hamur/server"

export const getApiAwait = defineHandler({
  route: "/api/await",
  method: "GET",
  raw: true,
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 50))
    return { text: "Await ok" }
  },
})
