import { defineHandler } from "hamur/server"

export const getApiN = defineHandler({
  route: "/api/n",
  method: "GET",
  raw: true,
  handler() {
    return 42
  },
})
