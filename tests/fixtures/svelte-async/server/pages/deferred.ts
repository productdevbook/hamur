import { defineHandler } from "hamur/server"

export const loadDeferredSlow = defineHandler({
  method: "GET",
  handler: () => new Promise<string>((resolve) => setTimeout(() => resolve("slow-value"), 100)),
})
