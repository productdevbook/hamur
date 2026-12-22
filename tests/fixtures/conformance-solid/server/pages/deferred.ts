import { defineHandler } from "hamur/server"

export const loadDeferred = defineHandler({
  method: "GET",
  handler: () => ({ fast: 1 }),
})

export const loadDeferredSlow = defineHandler({
  method: "GET",
  handler: () => new Promise<number>((resolve) => setTimeout(() => resolve(2), 500)),
})
