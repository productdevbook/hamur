import { setUserSession } from "@hamur/auth/server"
import { defineHandler, hashPassword } from "hamur/server"
import { attempts } from "./attempts.ts"
import { create, newHandle } from "./users.ts"

const signUp = {
  "~standard": {
    version: 1 as const,
    vendor: "example",
    validate: (value: unknown) => {
      const { name, email, password } = (value ?? {}) as { name?: unknown; email?: unknown; password?: unknown }
      if (typeof name !== "string" || !name.trim() || name.length > 64)
        return { issues: [{ message: "Enter a name of 1 to 64 characters" }] }
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(email.trim()))
        return { issues: [{ message: "Enter an email address" }] }
      if (typeof password !== "string" || password.length < 8 || password.length > 256)
        return { issues: [{ message: "Enter a password of 8 to 256 characters" }] }
      return { value: { name: name.trim(), email: email.trim().toLowerCase(), password } }
    },
  },
}

export const register = defineHandler({
  route: "/auth/register",
  method: "POST",
  middleware: [attempts],
  input: signUp,
  async handler({ name, email, password }: { name: string; email: string; password: string }, { event }) {
    const account = {
      id: crypto.randomUUID(),
      name,
      email,
      handle: newHandle(),
      passwordHash: await hashPassword(password),
    }
    await create(account)
    await setUserSession(event, { user: { id: account.id, name: account.name } })
    return { ok: true }
  },
})
