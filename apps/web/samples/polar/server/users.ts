import { hashPassword, verifyPassword } from "hamur/server"

export interface Account {
  id: string
  email: string
  emailVerified: boolean
  passwordHash: string
}

const accounts = new Map<string, Account>()
let seeded: Promise<void> | undefined

const seed = () =>
  (seeded ??= hashPassword("analytical-engine").then((passwordHash) => {
    for (const [id, emailVerified] of Object.entries({ ada: true, grace: false, joan: true }))
      accounts.set(id, { id, email: `${id}@buyer.test`, emailVerified, passwordHash })
  }))

export async function checkPassword(email: string, password: string): Promise<Account | undefined> {
  await seed()
  const account = [...accounts.values()].find((one) => one.email === email.trim().toLowerCase())
  return account && (await verifyPassword(account.passwordHash, password)) ? account : undefined
}

export async function deleteUser(id: string): Promise<void> {
  accounts.delete(id)
}

export async function hasAccount(id: string): Promise<boolean> {
  await seed()
  return accounts.has(id)
}
