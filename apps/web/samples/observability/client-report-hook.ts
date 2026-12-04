import { definePlugin } from "hamur/server"

export default definePlugin((server) => {
  server.hooks.hook("client:report", (report, event) => {
    if (report.type === "vital" && report.rating === "poor") {
      event.log.warn("Poor web vital", { name: report.name, value: report.value, path: report.path })
    }
  })
})
