import { defineRouteMiddleware } from "hamur/app"
import { k78Whoami } from "#server"

export default defineRouteMiddleware(async () => {
  await k78Whoami()
})
