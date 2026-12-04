import type { App } from "vue"
import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("app:adapter", (instance) => {
    app.state.set("adapterHook", "ran")
    ;(instance as App).use({ install: (vueApp) => void vueApp.provide("vuePlugin", "installed") })
  })
})
