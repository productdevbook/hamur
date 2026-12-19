import { useAppKey } from "./app-key.ts"
import { derivedKey } from "./master-key.ts"
import type { HamurPurpose } from "./seal.ts"

const CODE_BYTES = 16
const encoder = new TextEncoder()

/** For Hamur's own packages: 32 hex digits only a server with the app key can tell, the same for a purpose on every instance and after a restart. */
export async function derivedCode(purpose: HamurPurpose): Promise<string> {
  const info = encoder.encode(`hamur-code:${purpose}`)
  const algorithm: HmacImportParams & { length: number } = { name: "HMAC", hash: "SHA-256", length: 256 }
  const key = await derivedKey(useAppKey()[0]!, new Uint8Array(0), info, algorithm, ["sign"])
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, info))
  return Array.from(mac.subarray(0, CODE_BYTES), (byte) => byte.toString(16).padStart(2, "0")).join("")
}
