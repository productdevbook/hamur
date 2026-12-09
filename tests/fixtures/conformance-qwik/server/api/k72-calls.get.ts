import { defineHandler } from "hamur/server"
import { calls } from "../utils/k.ts"

export const getApiK72Calls = defineHandler({
  route: "/api/k72-calls",
  method: "GET",
  raw: true,
  handler() {
    return { calls: calls.item }
  },
})
