import { hashPassword } from "hamur/server"
import { normalizeEmail } from "./utils/email.ts"

export interface Account {
  id: string
  name: string
  email: string
  plan: "free" | "pro"
  passwordHash: string
}

/** The demo account; replace this module with your database. */
export const DEMO = { email: "ada@example.com", password: "analytical-engine" }

let accounts: Promise<Account[]> | undefined

function all(): Promise<Account[]> {
  accounts ??= hashPassword(DEMO.password).then((passwordHash) => [
    { id: "ada", name: "Ada", email: DEMO.email, plan: "pro", passwordHash },
  ])
  return accounts
}

export const findByEmail = async (email: string) =>
  (await all()).find((account) => account.email === normalizeEmail(email))
export const findById = async (id: string) => (await all()).find((account) => account.id === id)
