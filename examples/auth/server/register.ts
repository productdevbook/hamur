import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, std } from "hamur/server"
import { attempts } from "./attempts.ts"
import { create, newHandle, normalizeEmail } from "./users.ts"

const signUp = std.object({
  name: std.string({ min: 1, max: 64 }),
  email: std.string({ pattern: /^[^\s@]+@[^\s@]+$/ }),
  password: std.string({ min: 8, max: 256 }),
})

export const register = defineHandler({
  route: "/auth/register",
  method: "POST",
  middleware: [attempts],
  input: signUp,
  async handler({ name: given, email, password }, { event }) {
    const name = given.trim()
    if (!name) throw createError({ status: 400, message: "Enter a name of 1 to 64 characters" })
    const account = {
      id: crypto.randomUUID(),
      name,
      email: normalizeEmail(email),
      handle: newHandle(),
      passwordHash: await hashPassword(password),
    }
    await create(account)
    await setUserSession(event, { user: { id: account.id, name: account.name } })
    return { ok: true }
  },
})
