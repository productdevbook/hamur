import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, std } from "hamur/server"
import { createAccount } from "./accounts.ts"
import { addressLimit } from "./attempts.ts"

const account = std.object({
  name: std.string({ min: 1, max: 64, pattern: /\S/ }),
  email: std.string({ max: 254, pattern: /^[^\s@]+@[^\s@]+$/ }),
  password: std.string({ min: 8, max: 256 }),
})

export const signup = defineHandler({
  route: "/auth/signup",
  method: "POST",
  middleware: [addressLimit],
  input: account,
  async handler({ name, email, password }, { event }) {
    const user = await createAccount(name.trim(), email, await hashPassword(password))
    if (!user) throw createError({ status: 409, message: "This email has an account already" })
    await setUserSession(event, { user })
    return { ok: true }
  },
})
