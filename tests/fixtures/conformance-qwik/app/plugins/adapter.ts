import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("app:adapter", () => app.state.set("adapterHook", "ran"))
})
