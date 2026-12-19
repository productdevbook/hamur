import type { WebAuthnCredential } from "@hamur/auth/server"
import { createError, hashPassword } from "hamur/server"

export interface Account {
  id: string
  name: string
  email: string
  handle: string
  passwordHash?: string
}

export const newHandle = (): string => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url")

export const DEMO = { email: "ada@example.com", password: "analytical-engine" }

const accounts = new Map<string, Account>()
const credentials = new Map<string, WebAuthnCredential>()
let seeded: Promise<void> | undefined

function seed(): Promise<void> {
  seeded ??= hashPassword(DEMO.password).then((passwordHash) => {
    accounts.set("ada", { id: "ada", name: "ada", email: DEMO.email, handle: newHandle(), passwordHash })
  })
  return seeded
}

async function all(): Promise<Account[]> {
  await seed()
  return [...accounts.values()]
}

/** The one spelling an address is stored, looked up and limited by. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

export const findByEmail = async (email: string) =>
  (await all()).find((account) => account.email === normalizeEmail(email))
export const findByName = async (name: string) => (await all()).find((account) => account.name === name)
export const findById = async (id: string) => (await all()).find((account) => account.id === id)
export const findByHandle = async (handle: string) => (await all()).find((account) => account.handle === handle)

export async function save(account: Account): Promise<void> {
  await seed()
  accounts.set(account.id, account)
}

export async function create(account: Account): Promise<void> {
  await seed()
  for (const other of accounts.values()) {
    if (other.email === account.email || other.name === account.name)
      throw createError({ status: 409, message: "That email or name is taken" })
  }
  accounts.set(account.id, account)
}

export async function rehash(id: string, passwordHash: string): Promise<void> {
  const account = await findById(id)
  if (account) account.passwordHash = passwordHash
}

export const findCredential = async (id: string) => credentials.get(id)

export async function saveCredential(credential: WebAuthnCredential): Promise<void> {
  if (credentials.has(credential.id)) throw new Error("credential id already registered")
  credentials.set(credential.id, credential)
}
