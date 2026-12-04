import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("page:finish", () => {
    const target = window as { __finish?: string[] }
    ;(target.__finish ??= []).push(document.querySelector("h1")?.textContent ?? "")
  })
})
