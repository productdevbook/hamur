import { definePlugin, navigateTo } from "hamur/app"

export default definePlugin(async (app) => {
  const { pathname } = new URL(app.event?.request.url ?? location.href)
  if (pathname.startsWith("/account") && app.cookies?.get("member") === undefined) await navigateTo("/login")
})
