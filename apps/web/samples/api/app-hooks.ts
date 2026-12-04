import { definePlugin } from "hamur/app"
import type { AppHooks } from "hamur/app"

const onError: AppHooks["page:error"] = (error) => console.error(error.status, error.message)

export default definePlugin((app) => {
  app.hooks.hook("page:start", (route) => console.log("to", route.path))
  app.hooks.hook("page:error", onError)
})
