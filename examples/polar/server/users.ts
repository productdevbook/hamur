import { hashPassword, verifyPassword } from "hamur/server"

const DEMO = { id: "ada", email: "ada@buyer.test", emailVerified: true }
let hash: Promise<string> | undefined

export async function checkPassword(email: string, password: string) {
  const valid = await verifyPassword(await (hash ??= hashPassword("analytical-engine")), password)
  return valid && email.trim().toLowerCase() === DEMO.email ? DEMO : undefined
}
