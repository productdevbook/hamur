import { definePlugin } from "hamur/app"
import { useRouter } from "@hamur/adapter-html"
import { loadK59 } from "#server"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      const button = (event.target as Element).closest<HTMLElement>("[data-k59]")
      if (button) void (button.dataset.k59 === "a" ? useRouter().refresh(loadK59) : useRouter().refresh())
    })
  })
})
