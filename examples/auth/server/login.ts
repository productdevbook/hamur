import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, needsRehash, std, verifyPassword } from "hamur/server"
import { attempts } from "./attempts.ts"
import { findByEmail, rehash } from "./users.ts"

const credentials = std.object({ email: std.string({ min: 1 }), password: std.string({ min: 1 }) })

let decoy: Promise<string> | undefined

export const login = defineHandler({
  route: "/auth/login",
  method: "POST",
  middleware: [attempts],
  input: credentials,
  async handler({ email, password }, { event }) {
    const account = await findByEmail(email)
    const hash = account?.passwordHash ?? (await (decoy ??= hashPassword("not a password")))
    const valid = await verifyPassword(hash, password)
    if (!account?.passwordHash || !valid) throw createError({ status: 401, message: "Wrong email or password" })
    if (needsRehash(hash)) await rehash(account.id, await hashPassword(password))
    await setUserSession(event, { user: { id: account.id, name: account.name } })
    return { ok: true }
  },
})
