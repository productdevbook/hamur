import { definePlugin } from "hamur/app"
import type { Blocker } from "@hamur/adapter-html"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      const button = (event.target as Element).closest<HTMLElement>("[data-k60]")
      const blocker = (window as { __k60?: Blocker }).__k60
      if (button && blocker) (button.dataset.k60 === "stay" ? blocker.reset : blocker.proceed)()
    })
  })
})
