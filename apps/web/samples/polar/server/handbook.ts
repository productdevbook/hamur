import { requireAccess } from "@hamur/polar/middleware"
import { defineHandler } from "hamur/server"

export const readHandbook = defineHandler({
  route: "/api/handbook",
  method: "GET",
  middleware: [requireAccess("handbook")],
  handler: () => ({ chapters: ["Read the numbers", "Write the report"] }),
})
