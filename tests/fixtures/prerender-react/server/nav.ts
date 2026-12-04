import { defineHandler } from "hamur/server"

export const apiNav = defineHandler({
  route: "/api/nav",
  method: "GET",
  handler() {
    const counter = globalThis as { __prerenderReactNavRuns?: number }
    counter.__prerenderReactNavRuns = (counter.__prerenderReactNavRuns ?? 0) + 1
    return { items: ["home", "docs"] }
  },
})
