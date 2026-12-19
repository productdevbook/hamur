import { useRuntimeConfig } from "@hamur/adapter-html"
import { $fetch, definePlugin, withBase } from "hamur/app"

/** The URL of the app path the sign-in was asked for, or of the admin; never another site. */
function destination(baseURL: string): string {
  const asked = new URLSearchParams(location.search).get("redirect") ?? ""
  const url = URL.canParse(asked, location.origin) ? new URL(asked, location.origin) : undefined
  const path = asked && url?.origin === location.origin ? url.pathname + url.search + url.hash : "/admin"
  return location.origin + withBase(path, baseURL)
}

export default definePlugin((app) => {
  const { baseURL } = useRuntimeConfig().app
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("submit", (event) => {
      const form = (event.target as Element).closest<HTMLFormElement>("[data-account-form]")
      if (!form) return
      event.preventDefault()
      $fetch(form.dataset.accountForm!, { method: "POST", body: Object.fromEntries(new FormData(form)) }).then(
        () => location.assign(destination(baseURL)),
        (error: { data?: { message?: string } }) => {
          const alert = form.querySelector<HTMLElement>("[role=alert]")!
          alert.textContent = error.data?.message ?? "That did not work. Try again."
          alert.hidden = false
        },
      )
    })
  })
})
