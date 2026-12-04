import { useUserSession } from "@hamur/auth/html"
import { $fetch, definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("click", (event) => {
      if ((event.target as Element).closest("[data-logout]")) void useUserSession().clear()
    })
    document.addEventListener("submit", (event) => {
      const form = (event.target as Element).closest<HTMLFormElement>("[data-login-form]")
      if (!form) return
      event.preventDefault()
      const data = new FormData(form)
      $fetch("/auth/login", {
        method: "POST",
        body: { email: String(data.get("email") ?? ""), password: String(data.get("password") ?? "") },
      }).then(
        () => useUserSession().fetch(),
        () => {
          const error = form.querySelector<HTMLElement>("[data-login-error]")
          if (error) error.hidden = false
        },
      )
    })
  })
})
