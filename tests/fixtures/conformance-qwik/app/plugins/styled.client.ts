import { definePlugin } from "hamur/app"

/** Marks the server's head styles, then applies the head before hydration and after each page on /styled, as a module that keeps a head entry of its own does. */
export default definePlugin((app) => {
  const styled = () => location.pathname.startsWith("/styled")
  if (!styled()) return
  for (const el of document.querySelectorAll("style[data-hamur-head]")) (el as { __server?: boolean }).__server = true
  app.head.apply()
  app.hooks.hook("page:finish", () => {
    if (styled()) app.head.apply()
  })
})
