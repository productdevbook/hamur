import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, verifyPassword } from "hamur/server"
import type { StandardSchemaV1 } from "hamur/server"
import { findByEmail } from "./accounts.ts"
import { accountLimit, addressLimit, guessLimit } from "./attempts.ts"

const credentials: StandardSchemaV1<unknown, { email: string; password: string }> = {
  "~standard": {
    version: 1,
    vendor: "{{name}}",
    validate: (value) => {
      const { email, password } = (value ?? {}) as { email?: unknown; password?: unknown }
      return typeof email === "string" && email && typeof password === "string" && password
        ? { value: { email, password } }
        : { issues: [{ message: "Enter an email and a password" }] }
    },
  },
}

let decoy: Promise<string> | undefined

export const login = defineHandler({
  route: "/auth/login",
  method: "POST",
  middleware: [addressLimit, guessLimit, accountLimit],
  input: credentials,
  async handler({ email, password }, { event }) {
    const account = await findByEmail(email)
    const hash = account?.passwordHash ?? (await (decoy ??= hashPassword("not a password")))
    const valid = await verifyPassword(hash, password)
    if (!account || !valid) throw createError({ status: 401, message: "Wrong email or password" })
    await setUserSession(event, { user: { id: account.id, name: account.name, email: account.email } })
    return { ok: true }
  },
})
