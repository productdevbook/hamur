import { getUserSession, setUserSession, webAuthnAuthenticate, webAuthnRegister } from "@hamur/auth/server"
import { createError, defineHandler } from "hamur/server"
import { findCredential, findUserByHandle, findUserByName, saveCredential, saveUser } from "./users.ts"

export const passkeyRegister = defineHandler({
  route: "/auth/passkey/register",
  method: "POST",
  raw: true,
  handler: webAuthnRegister({
    userVerification: "required",
    async validateUser(user, event) {
      const existing = await findUserByName(user.userName)
      if (existing && (await getUserSession(event)).user?.name !== existing.name)
        throw createError({ status: 401, message: "Sign in to add a passkey" })
    },
    getUserHandle: async (_event, userName) => (await findUserByName(userName))?.handle,
    async onSuccess(event, { credential, user }) {
      await saveCredential(credential)
      const existing = await findUserByHandle(user.userHandle)
      const record = existing ?? {
        id: crypto.randomUUID(),
        email: `${user.userName}@passkey.invalid`,
        name: user.userName,
        role: "member" as const,
        handle: user.userHandle,
      }
      if (!existing) await saveUser(record)
      await setUserSession(event, {
        user: { id: record.id, name: record.name, role: record.role },
        loggedInAt: Date.now(),
      })
    },
  }),
})

export const passkeyLogin = defineHandler({
  route: "/auth/passkey/login",
  method: "POST",
  raw: true,
  handler: webAuthnAuthenticate({
    userVerification: "required",
    getCredential: (_event, id) => findCredential(id),
    async onSuccess(event, { credential, counter, backedUp }) {
      Object.assign(credential, { counter, backedUp })
      const user = await findUserByHandle(credential.userHandle)
      if (!user) throw createError({ status: 401, message: "Unknown passkey" })
      await setUserSession(event, { user: { id: user.id, name: user.name, role: user.role }, loggedInAt: Date.now() })
    },
  }),
})
