import { defineHandler } from "hamur/server"

export const loadSlowLate = defineHandler({
  method: "GET",
  handler: () => new Promise<string>((resolve) => setTimeout(() => resolve("Late text"), 300)),
})
