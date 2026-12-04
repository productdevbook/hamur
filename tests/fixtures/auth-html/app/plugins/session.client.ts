import { $fetch, definePlugin } from "hamur/app"
import { useUserSession } from "@hamur/auth/html"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      const target = event.target as Element
      if (target.closest("[data-logout]")) void useUserSession().clear()
      if (target.closest("[data-login]")) void $fetch("/login", { method: "POST" }).then(() => useUserSession().fetch())
    })
  })
})
