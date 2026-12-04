/// <reference path="../env.d.ts" />
import { fetchAfterMount } from "#hamur/auth/client"
import { definePlugin } from "hamur/app"
import { authStore } from "./store.ts"

export default definePlugin((app) => {
  if (!fetchAfterMount) return
  app.hooks.hookOnce("app:mounted", () => {
    const store = authStore(app)
    if (!store.get().ready) store.fetch().catch(() => {})
  })
})
