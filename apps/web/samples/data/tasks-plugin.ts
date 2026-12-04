import { definePlugin } from "hamur/server"

export default definePlugin((server) => {
  server.hooks.hook("task:error", (error, { name, trigger, scheduledTime }) => {
    console.error(`task ${name} (${trigger}) failed`, scheduledTime, error)
  })
})
