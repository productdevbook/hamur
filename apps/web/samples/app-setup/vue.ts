import { definePlugin } from "hamur/app"
import type { App, Plugin } from "vue"

const theme: Plugin = {
  install(app) {
    app.provide("theme", "dark")
  },
}

export default definePlugin({
  hooks: {
    "app:adapter": (instance) => {
      ;(instance as App).use(theme)
    },
  },
})
