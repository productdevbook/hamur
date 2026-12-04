import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.state.set("order", [...((app.state.get("order") as string[] | undefined) ?? []), "CLIENT_PLUGIN_MARKER"])
})
