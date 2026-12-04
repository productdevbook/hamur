import { clearError } from "@hamur/adapter-html"
import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-k61-retry]")) void clearError()
    })
  })
})
