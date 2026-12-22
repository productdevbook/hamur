import { defineHandler } from "hamur/server"

export const loadDeferredFail = defineHandler({
  method: "GET",
  handler: () => ({ fast: 1 }),
})

export const loadDeferredFailSlow = defineHandler({
  method: "GET",
  handler: () => new Promise<number>((_, reject) => setTimeout(() => reject(new Error("K68 failed")), 100)),
})
