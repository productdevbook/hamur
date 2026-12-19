import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, std, verifyPassword } from "hamur/server"
import { findByEmail } from "./accounts.ts"
import { accountLimit, addressLimit, guessLimit } from "./attempts.ts"

const credentials = std.object({ email: std.string({ min: 1 }), password: std.string({ min: 1 }) })

let decoy: Promise<string> | undefined

export const login = defineHandler({
  route: "/auth/login",
  method: "POST",
  middleware: [addressLimit, guessLimit, accountLimit],
  input: credentials,
  async handler({ email, password }, { event }) {
    const account = await findByEmail(email)
    const hash = account?.password_hash ?? (await (decoy ??= hashPassword("not a password")))
    const valid = await verifyPassword(hash, password)
    if (!account || !valid) throw createError({ status: 401, message: "Wrong email or password" })
    await setUserSession(event, { user: { id: account.id, name: account.name, email: account.email } })
    return { ok: true }
  },
})
