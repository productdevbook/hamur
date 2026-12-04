import { setUserSession } from "@hamur/auth/server"
import { createError, defineHandler, hashPassword, needsRehash, verifyPassword } from "hamur/server"
import { attempts } from "./attempts.ts"
import { schema } from "../forms/server/utils/schema.ts"
import { totpTicket } from "./totp.ts"
import { findUserByEmail, newHandle, savePasswordHash, saveUser } from "./users.ts"

const credentials = schema<{ email: string; password: string }>(
  {
    type: "object",
    properties: { email: { type: "string" }, password: { type: "string" } },
    required: ["email", "password"],
  },
  (value) => {
    const { email, password } = (value ?? {}) as { email?: unknown; password?: unknown }
    return typeof email === "string" && email && typeof password === "string" && password
      ? { value: { email, password } }
      : { issues: [{ message: "Enter an email and a password" }] }
  },
)

let decoy: Promise<string> | undefined

export const login = defineHandler({
  route: "/auth/login",
  method: "POST",
  middleware: [attempts],
  input: credentials,
  async handler({ email, password }, { event }) {
    const user = await findUserByEmail(email)
    const hash = user?.passwordHash ?? (await (decoy ??= hashPassword("not a password")))
    const valid = await verifyPassword(hash, password)
    if (!user?.passwordHash || !valid) throw createError({ status: 401, message: "Wrong email or password" })
    if (needsRehash(hash)) await savePasswordHash(user.id, hash, await hashPassword(password))
    if (user.totpSecret) return { ok: false, ticket: await totpTicket(user.id) }
    await setUserSession(event, { user: { id: user.id, name: user.name, role: user.role }, loggedInAt: Date.now() })
    return { ok: true }
  },
})

export const register = defineHandler({
  route: "/auth/register",
  method: "POST",
  middleware: [attempts],
  input: credentials,
  async handler({ email, password }, { event }) {
    if (await findUserByEmail(email)) throw createError({ status: 409, message: "That email is taken" })
    const user = {
      id: crypto.randomUUID(),
      email,
      name: email.split("@")[0]!,
      role: "member" as const,
      handle: newHandle(),
      passwordHash: await hashPassword(password),
    }
    await saveUser(user)
    await setUserSession(event, { user: { id: user.id, name: user.name, role: user.role }, loggedInAt: Date.now() })
    return { ok: true }
  },
})
