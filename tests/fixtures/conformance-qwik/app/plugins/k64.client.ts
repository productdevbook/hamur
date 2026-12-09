import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("page:transition:finish", () => {
    const target = window as { __k64Finish?: number }
    target.__k64Finish = (target.__k64Finish ?? 0) + 1
  })
})
