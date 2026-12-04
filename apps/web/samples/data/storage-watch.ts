import { definePlugin, useStorage } from "hamur/server"

export default definePlugin((server) => {
  const unwatch = useStorage("content").watch((event, key) => {
    console.log(`content ${event}: ${key}`)
  })
  server.hooks.hook("close", unwatch)
})
