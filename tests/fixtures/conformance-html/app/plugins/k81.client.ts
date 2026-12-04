import { definePlugin } from "hamur/app"
import { useAction } from "@hamur/adapter-html"
import { k81Toggle } from "#server"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-k81]")) void useAction(k81Toggle).run()
    })
  })
})
