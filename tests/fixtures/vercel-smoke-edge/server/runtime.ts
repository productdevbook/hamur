import { defineHandler } from "hamur/server"

export const getRuntime = defineHandler({
  route: "/api/runtime",
  method: "GET",
  raw: true,
  handler() {
    return {
      edge: typeof (globalThis as { EdgeRuntime?: unknown }).EdgeRuntime === "string",
      node: typeof (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node === "string",
    }
  },
})
