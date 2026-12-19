import { $fetch, definePlugin } from "hamur/app"

/** The path the sign-in was asked for, or the admin; never another site. */
function destination(): string {
  const asked = new URLSearchParams(location.search).get("redirect") ?? "/admin"
  const url = URL.canParse(asked, location.origin) ? new URL(asked, location.origin) : undefined
  return url?.origin === location.origin ? url.href : "/admin"
}

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("submit", (event) => {
      const form = (event.target as Element).closest<HTMLFormElement>("[data-account-form]")
      if (!form) return
      event.preventDefault()
      $fetch(form.dataset.accountForm!, { method: "POST", body: Object.fromEntries(new FormData(form)) }).then(
        () => location.assign(destination()),
        (error: { data?: { message?: string } }) => {
          const alert = form.querySelector<HTMLElement>("[role=alert]")!
          alert.textContent = error.data?.message ?? "That did not work. Try again."
          alert.hidden = false
        },
      )
    })
  })
})
