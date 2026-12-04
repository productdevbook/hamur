import { getUserSession, setUserSession, webAuthnAuthenticate, webAuthnRegister } from "@hamur/auth/server"
import { createError, defineHandler } from "hamur/server"
import { findByHandle, findByName, findCredential, save, saveCredential } from "./users.ts"

export const passkeyRegister = defineHandler({
  route: "/auth/passkey/register",
  method: "POST",
  raw: true,
  handler: webAuthnRegister({
    async validateUser(user, event) {
      const existing = await findByName(user.userName)
      if (existing && (await getUserSession(event)).user?.name !== existing.name)
        throw createError({ status: 401, message: "Sign in to add a passkey" })
    },
    getUserHandle: async (_event, userName) => (await findByName(userName))?.handle,
    async onSuccess(event, { credential, user }) {
      await saveCredential(credential)
      const existing = await findByHandle(user.userHandle)
      const account = existing ?? {
        id: `passkey:${user.userHandle}`,
        name: user.userName,
        email: `${user.userHandle}@users.invalid`,
        handle: user.userHandle,
      }
      if (!existing) await save(account)
      await setUserSession(event, { user: { id: account.id, name: account.name } })
    },
  }),
})

export const passkeyLogin = defineHandler({
  route: "/auth/passkey/login",
  method: "POST",
  raw: true,
  handler: webAuthnAuthenticate({
    getCredential: (_event, id) => findCredential(id),
    async onSuccess(event, { credential, counter, backedUp }) {
      Object.assign(credential, { counter, backedUp })
      const account = await findByHandle(credential.userHandle)
      if (!account) throw createError({ status: 401, message: "Unknown passkey" })
      await setUserSession(event, { user: { id: account.id, name: account.name } })
    },
  }),
})
