import { defineHandler } from "hamur/server"
import { hookMessages } from "./hook-log.ts"

export const hookLines = defineHandler({
  route: "/api/hook-lines",
  method: "GET",
  raw: true,
  handler() {
    return { lines: hookMessages }
  },
})
