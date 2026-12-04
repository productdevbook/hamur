import { definePlugin, useHydration } from "hamur/app"
import { createPinia } from "pinia"
import type { App } from "vue"
import { useVisitor } from "../../shared/visitor.ts"

export default definePlugin((app) => {
  const pinia = createPinia()
  useHydration(
    app,
    "pinia",
    () => pinia.state.value,
    (value) => {
      pinia.state.value = value
    },
  )
  app.hooks.hook("app:adapter", (instance) => {
    ;(instance as App).use(pinia)
    if (app.event) useVisitor(pinia).servedAt = new Date().toISOString()
  })
})
