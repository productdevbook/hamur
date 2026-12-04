import { definePlugin } from "hamur/server"

export const stamp = definePlugin((server) => {
  server.hooks.hook("beforeResponse", (_event, response) => {
    response.headers.set("x-layer", "stamp")
  })
})
