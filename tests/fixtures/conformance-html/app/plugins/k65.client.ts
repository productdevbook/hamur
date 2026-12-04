import { createAnnouncer } from "hamur/adapter"
import { navigateTo } from "@hamur/adapter-html"
import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-k65-save]")) createAnnouncer(app).assertive("Saved")
    })
    document.addEventListener("input", (event) => {
      const input = event.target as HTMLInputElement
      if (input.id === "k65-q") void navigateTo(`/k65-search?q=${input.value}`, { replace: true })
    })
  })
})
