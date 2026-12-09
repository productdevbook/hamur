import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("app:created", () => {
    const { c612, c612Head } = document.documentElement.dataset
    ;(window as { __c612?: { element: string | null; head: string | null } }).__c612 = {
      element: c612 ?? null,
      head: c612Head ?? null,
    }
  })
})
