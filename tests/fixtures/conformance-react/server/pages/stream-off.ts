import { defineHandler } from "hamur/server"

export const loadStreamOffChild = defineHandler({
  method: "GET",
  handler: () => new Promise<string>((resolve) => setTimeout(() => resolve("K67 child ready"), 500)),
})
