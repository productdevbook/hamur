import { requireAccess } from "@hamur/polar/middleware"
import { trackUsage } from "@hamur/polar/server"
import { defineHandler, std } from "hamur/server"

export const exportReport = defineHandler({
  route: "/api/exports",
  method: "POST",
  middleware: [requireAccess("pro")],
  input: std.object({ report: std.string({ min: 1, max: 40 }) }),
  async handler({ report }, { event }) {
    const day = new Date().toISOString().slice(0, 10)
    await trackUsage(event, "exports", { id: `${report}:${day}` })
    return { csv: "month,visits\n2026-11,1204\n" }
  },
})
