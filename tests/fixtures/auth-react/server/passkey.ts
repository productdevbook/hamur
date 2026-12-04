import { setUserSession, webAuthnAuthenticate, webAuthnRegister, type WebAuthnCredential } from "@hamur/auth/server"
import { createError, defineHandler } from "hamur/server"

const accounts = new Map<string, WebAuthnCredential[]>()
const owners = new Map<string, string>()

export const passkeyRegister = defineHandler({
  route: "/passkey/register",
  method: "POST",
  raw: true,
  handler: webAuthnRegister({
    validateUser(user) {
      if (accounts.has(user.userName)) throw createError({ status: 409, message: "Name taken" })
    },
    async onSuccess(event, { credential, user }) {
      accounts.set(user.userName, [credential])
      owners.set(credential.id, user.userName)
      await setUserSession(event, { user: { name: user.userName } })
    },
  }),
})

export const passkeyLogin = defineHandler({
  route: "/passkey/login",
  method: "POST",
  raw: true,
  handler: webAuthnAuthenticate({
    async getCredential(_, id) {
      const userName = owners.get(id)
      return userName === undefined ? undefined : accounts.get(userName)?.find((credential) => credential.id === id)
    },
    async onSuccess(event, { credential, counter, backedUp }) {
      Object.assign(credential, { counter, backedUp })
      await setUserSession(event, { user: { name: owners.get(credential.id)! } })
    },
  }),
})
