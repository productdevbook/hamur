import type { PasswordBackend } from "./index.ts"

/** PBKDF2-HMAC-SHA-256 through `crypto.subtle.deriveBits`. */
export async function pbkdf2Subtle(
  password: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", password, "PBKDF2", false, ["deriveBits"])
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, length * 8),
  )
}

const backend: PasswordBackend = { pbkdf2: pbkdf2Subtle, scryptMemory: 128 * 1024 * 1024 }

export default backend
