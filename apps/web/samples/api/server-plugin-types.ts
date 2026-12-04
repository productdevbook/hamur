import { definePlugin } from "hamur/server"
import type { HamurServer, ServerHooks, ServerPlugin } from "hamur/server"

const onError: ServerHooks["error"] = (error, event) => console.error(event.url.pathname, error)

const plugin: ServerPlugin = (server: HamurServer) => {
  server.hooks.hook("error", onError)
  server.hooks.hook("close", () => console.log("bye"))
}

export default definePlugin(plugin)
