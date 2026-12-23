import { requireAccess } from "@hamur/polar/middleware"
import { defineHandler } from "hamur/server"

export const listReports = defineHandler({
  route: "/api/reports",
  method: "GET",
  middleware: [requireAccess("pro")],
  handler: () => [{ id: "2026-11", title: "November 2026" }],
})
