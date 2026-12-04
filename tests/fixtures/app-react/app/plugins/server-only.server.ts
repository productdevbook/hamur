import { definePlugin } from "hamur/app"

export default definePlugin({
  dependsOn: ["order"],
  setup(app) {
    const { greet } = app as unknown as { greet: (name: string) => string }
    app.state.set("order", [...(app.state.get("order") as string[]), "server-only", greet("SERVER_PLUGIN_MARKER")])
  },
})
