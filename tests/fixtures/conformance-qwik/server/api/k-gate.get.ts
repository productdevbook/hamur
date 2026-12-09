import { defineHandler } from "hamur/server"
import { calls } from "../utils/k.ts"

export const getApiKGate = defineHandler({
  route: "/api/k-gate",
  method: "GET",
  raw: true,
  handler() {
    return calls
  },
})
