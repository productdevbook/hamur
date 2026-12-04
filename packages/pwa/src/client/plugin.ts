/// <reference path="../env.d.ts" />
import { definePlugin } from "hamur/app"
import options from "#hamur/pwa/options"
import { pwaStore } from "./store.ts"

export default definePlugin((app) => {
  const store = pwaStore()
  store.start(options)
  app.hooks.hook("app:update", () => store.refresh())
  return { provide: { pwa: store } }
})
