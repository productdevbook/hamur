import { defineHandler } from "hamur/server"
import greeting from "#hamur/hello-greeting"
import secret from "#hamur/server-secret"

export const getModule = defineHandler({
  route: "/api/module",
  method: "GET",
  handler: (_, { event }) => ({ greeting, middleware: event.context.fromModule as string }),
})

export const postModule = defineHandler({ route: "/api/module", method: "POST", handler: () => ({ posted: true }) })

export const getSecret = defineHandler({ route: "/api/secret", method: "GET", handler: () => ({ secret }) })
