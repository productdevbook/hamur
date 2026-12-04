import { definePlugin } from "hamur/app"
import { whoami } from "#server"

export default definePlugin(async (app) => {
  const { user } = await whoami()
  app.state.set("user", user)
})
