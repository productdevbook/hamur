import { defineHandler } from "hamur/server"

export const getRuntime = defineHandler({
  route: "/api/runtime",
  method: "GET",
  raw: true,
  handler() {
    return { deno: typeof (globalThis as { Deno?: unknown }).Deno !== "undefined" }
  },
})
