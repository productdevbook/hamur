import { defineHandler } from "hamur/server"

export const greet = defineHandler({
  method: "GET",
  handler: async (name: string) => `Hello ${name}`,
})
