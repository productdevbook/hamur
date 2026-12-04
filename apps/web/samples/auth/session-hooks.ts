import { createError, definePlugin, useStorage } from "hamur/server"
import { findUserByName } from "./users.ts"

declare module "@hamur/auth" {
  interface UserSession {
    roles?: string[]
  }
}

export default definePlugin((server) => {
  server.hooks.hook("auth:session:fetch", async (session) => {
    if (!session.user) return
    const record = await findUserByName(session.user.name)
    if (!record) throw createError({ status: 403, message: "Account removed" })
    session.roles = [record.role]
  })
  server.hooks.hook("auth:session:clear", async (session) => {
    if (session.user) await useStorage("session-index").removeItem(`${session.user.id}:${session.id}`)
  })
})
