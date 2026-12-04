import { definePlugin } from "hamur/app"
import { captureException } from "./reporter.ts"

export default definePlugin((app) => {
  app.hooks.hook("app:error", (error, info) => {
    if (error.status < 500) return
    captureException(error, { source: info.source })
  })
})
