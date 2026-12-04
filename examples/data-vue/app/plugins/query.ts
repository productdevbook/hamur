import { definePlugin } from "hamur/app"
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query"
import type { App } from "vue"

export default definePlugin((app) => {
  app.hooks.hook("app:adapter", (instance) => {
    ;(instance as App).use(VueQueryPlugin, { queryClient: new QueryClient() })
  })
})
