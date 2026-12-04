import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.state.set("appPlugin", "MODULE_APP_PLUGIN")
})
