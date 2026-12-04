import { defineHandler } from "hamur/server"
import { requireLogin } from "./guards/login.ts"

export const listUsers = defineHandler({
  method: "GET",
  middleware: [requireLogin],
  handler: () => [{ id: 1, name: "ada" }],
})
