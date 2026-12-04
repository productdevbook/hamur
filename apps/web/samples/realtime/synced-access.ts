import { createError, definePlugin } from "hamur/server"

export const access = definePlugin((server) => {
  server.hooks.hook("syncedState:access", ({ event, room, mode }) => {
    if (room.startsWith("user:") && room !== `user:${event.context.userId}`)
      throw createError({ status: 403, message: "Not your room" })
    if (room === "announcements" && mode === "write") throw createError({ status: 403 })
  })
})
