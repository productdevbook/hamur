import { definePlugin } from "hamur/server"

export const pluginStamp = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (_event, response) => {
    response.headers.set("x-plugin", "stamp")
  })
})
