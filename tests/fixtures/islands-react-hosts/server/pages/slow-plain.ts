import { defineHandler } from "hamur/server"

export const loadSlowPlainLate = defineHandler({
  method: "GET",
  handler: () => new Promise<string>((resolve) => setTimeout(() => resolve("Late text"), 300)),
})
