import { defineHandler } from "hamur/server"
import { buildTime } from "../../macros/build-time.ts" with { type: "macro" }

export const getApiBuildTime = defineHandler({
  route: "/api/build-time",
  method: "GET",
  raw: true,
  handler() {
    return { builtAt: buildTime() }
  },
})
