import { useDatabase, type Row } from "@hamur/db/server"

export type Account = Row<"users">

/** The one spelling an address is stored, looked up and limited by. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

export const findByEmail = (email: string) =>
  useDatabase().first<Account>`select * from users where email = ${normalizeEmail(email)}`

/** The new account, or `undefined` when the address has one already. */
export async function createAccount(
  name: string,
  email: string,
  passwordHash: string,
): Promise<{ id: string; name: string; email: string } | undefined> {
  const account = { id: crypto.randomUUID(), name, email: normalizeEmail(email) }
  const { changes } = await useDatabase()
    .run`insert into users (id, name, email, password_hash, created_at) values (${account.id}, ${account.name}, ${account.email}, ${passwordHash}, ${new Date().toISOString()}) on conflict (email) do nothing`
  return changes ? account : undefined
}
