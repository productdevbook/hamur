import { definePlugin } from "hamur/server"

export default definePlugin((server) => {
  server.hooks.hook("beforeResponse", (_event, response) => {
    response.headers.set("x-module-plugin", "1")
  })
})
