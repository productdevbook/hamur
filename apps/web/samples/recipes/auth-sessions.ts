import { clearUserSession, requireUserSession, setUserSession } from "@hamur/auth/server"
import {
  createError,
  defineHandler,
  hashPassword,
  verifyPassword,
  type HamurEvent,
  type StandardSchemaV1,
} from "hamur/server"

interface Account {
  id: string
  name: string
  passwordHash: string
}

export const accounts = new Map<string, Account>()

let decoy: Promise<string> | undefined

export async function signUp(event: HamurEvent, name: string, password: string) {
  if (accounts.has(name)) throw createError({ status: 409, message: "That name is taken" })
  const account = { id: crypto.randomUUID(), name, passwordHash: await hashPassword(password) }
  accounts.set(name, account)
  await setUserSession(event, { user: { id: account.id, name } })
  return { id: account.id, name }
}

export async function signIn(event: HamurEvent, name: string, password: string) {
  const account = accounts.get(name)
  const hash = account?.passwordHash ?? (await (decoy ??= hashPassword("not a password")))
  const valid = await verifyPassword(hash, password)
  if (!account || !valid) throw createError({ status: 401, message: "Wrong name or password" })
  await setUserSession(event, { user: { id: account.id, name } })
  return { id: account.id, name }
}

const credentials: StandardSchemaV1<unknown, { name: string; password: string }> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate(value) {
      const { name, password } = (value ?? {}) as { name?: unknown; password?: unknown }
      return typeof name === "string" && name && typeof password === "string" && password
        ? { value: { name, password } }
        : { issues: [{ message: "Enter a name and a password" }] }
    },
  },
}

export const register = defineHandler({
  route: "/auth/register",
  method: "POST",
  input: credentials,
  handler: ({ name, password }: { name: string; password: string }, { event }) => signUp(event, name, password),
})

export const login = defineHandler({
  route: "/auth/login",
  method: "POST",
  input: credentials,
  handler: ({ name, password }: { name: string; password: string }, { event }) => signIn(event, name, password),
})

export const logout = defineHandler({
  route: "/auth/logout",
  method: "POST",
  async handler(_, { event }) {
    await clearUserSession(event)
    return { ok: true }
  },
})

export const me = defineHandler({
  route: "/auth/me",
  method: "GET",
  async handler(_, { event }) {
    return (await requireUserSession(event)).user
  },
})
