const encoder = new TextEncoder()
const ITERATIONS = 100_000
const SALT = encoder.encode("hamur-session")

const masters = new Map<string, Promise<CryptoKey>>()

/** PBKDF2-SHA-256 over the secret's UTF-8 text, salt `hamur-session`, once per secret per process; usable only as HKDF input. */
export function masterKey(secret: string): Promise<CryptoKey> {
  let master = masters.get(secret)
  if (!master) {
    master = (async () => {
      const material = await crypto.subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveBits"])
      const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt: SALT, iterations: ITERATIONS },
        material,
        256,
      )
      return crypto.subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"])
    })()
    master.catch(() => masters.delete(secret))
    masters.set(secret, master)
  }
  return master
}

/** HKDF-SHA-256 over the secret's master key with the use's salt and `info`. */
export async function derivedKey(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  algorithm: AesKeyGenParams | HmacImportParams,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info },
    await masterKey(secret),
    algorithm,
    false,
    usages,
  )
}
