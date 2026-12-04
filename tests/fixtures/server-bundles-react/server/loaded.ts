import { defineHandler } from "hamur/server"

export const getLoaded = defineHandler({
  route: "/api/loaded",
  method: "GET",
  raw: true,
  handler: () => ({ loaded: (globalThis as { __branchesLoaded?: string[] }).__branchesLoaded ?? [] }),
})
