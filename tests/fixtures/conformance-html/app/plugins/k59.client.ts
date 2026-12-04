import { definePlugin } from "hamur/app"
import { useRouter } from "@hamur/adapter-html"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      const button = (event.target as Element).closest<HTMLElement>("[data-k59]")
      if (button) void useRouter().refresh(button.dataset.k59 === "a" ? "k59:a" : "k59:all")
    })
  })
})
