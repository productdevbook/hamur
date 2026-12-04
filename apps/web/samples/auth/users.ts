import type { WebAuthnCredential } from "@hamur/auth/server"

export interface UserRecord {
  id: string
  email: string
  name: string
  role: "admin" | "member"
  passwordHash?: string
  handle: string
  emailVerified?: boolean
  pendingTotp?: string
  totpSecret?: string
  recoveryHashes?: string[]
}

const records = new Map<string, UserRecord>()
const credentials = new Map<string, WebAuthnCredential>()

export const newHandle = (): string => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url")

export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

export const findUserByEmail = async (email: string) => records.get(normalizeEmail(email))

export const findUserById = async (id: string) => [...records.values()].find((record) => record.id === id)

export async function updateUser(id: string, patch: Partial<UserRecord>): Promise<void> {
  const record = await findUserById(id)
  if (record) Object.assign(record, patch)
}

export async function spendRecoveryHash(id: string, hash: string): Promise<boolean> {
  const hashes = (await findUserById(id))?.recoveryHashes
  const at = hashes?.indexOf(hash) ?? -1
  if (!hashes || at === -1) return false
  hashes.splice(at, 1)
  return true
}

export const findUserByName = async (name: string) => [...records.values()].find((record) => record.name === name)

export const findUserByHandle = async (handle: string) =>
  [...records.values()].find((record) => record.handle === handle)

export const listUserRecords = async () => [...records.values()]

export async function saveUser(record: UserRecord): Promise<void> {
  records.set(normalizeEmail(record.email), record)
}

export async function savePasswordHash(id: string, previous: string | undefined, next: string): Promise<boolean> {
  const record = [...records.values()].find((user) => user.id === id)
  if (!record || record.passwordHash !== previous) return false
  record.passwordHash = next
  return true
}

export const findCredential = async (id: string) => credentials.get(id)

export async function saveCredential(credential: WebAuthnCredential): Promise<void> {
  if (credentials.has(credential.id)) throw new Error("credential id already registered")
  credentials.set(credential.id, credential)
}
