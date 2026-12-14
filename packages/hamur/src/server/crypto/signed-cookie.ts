import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2275 } from "../../shared/diagnostics/server/HAMUR_E2275.ts"
import { HAMUR_E2276 } from "../../shared/diagnostics/server/HAMUR_E2276.ts"
import { useAppKey } from "./app-key.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"
import { derivedKey } from "./master-key.ts"

const MIN_SECRET = 32
const MAX_SECRETS = 8
const MAC_LENGTH = 43
const MAC_BYTES = 32
const COOKIE_INFO = new TextEncoder().encode("hamur-cookie")
const NO_SALT = new Uint8Array(0)
const encoder = new TextEncoder()

/** `true` is the app key; a string or a list is those secrets, the first signs and every one verifies. */
export type CookieSecret = true | string | string[]

const keys = new Map<string, Promise<CryptoKey>>()

/** The HMAC-SHA-256 key of a signed cookie, HKDF over the secret's master key, salt empty, `info` `hamur-cookie`. */
function macKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret)
  if (!key) {
    key = derivedKey(secret, NO_SALT, COOKIE_INFO, { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign", "verify"])
    key.catch(() => keys.delete(secret))
    keys.set(secret, key)
  }
  return key
}

/** The given secrets under the rules; the app key (which throws when the server has none) for `true` and `undefined`. */
export function cookieSecrets(secret: CookieSecret | undefined): readonly string[] {
  if (secret === undefined || secret === true) return useAppKey()
  const list: unknown[] = typeof secret === "string" ? [secret] : Array.isArray(secret) ? Array.from(secret) : []
  if (list.length > MAX_SECRETS) throw new DiagnosticError(HAMUR_E2275, { max: MAX_SECRETS })
  if (list.length === 0 || !list.every((entry) => typeof entry === "string" && entry.length >= MIN_SECRET))
    throw new DiagnosticError(HAMUR_E2276, { min: MIN_SECRET })
  return list as string[]
}

/** `<value>.<base64url HMAC-SHA-256 of "<name>=<value>">`, signed with the first secret. */
export async function signCookieValue(name: string, value: string, secrets: readonly string[]): Promise<string> {
  const mac = await crypto.subtle.sign("HMAC", await macKey(secrets[0]!), encoder.encode(`${name}=${value}`))
  return `${value}.${toBase64Url(new Uint8Array(mac))}`
}

/** The value and MAC bytes of a cookie that has the signed shape (a canonical 43-character MAC after the last dot), else `undefined`. */
export function parseSignedCookie(signed: string): { value: string; mac: Uint8Array<ArrayBuffer> } | undefined {
  const dot = signed.lastIndexOf(".")
  if (dot === -1 || signed.length - dot - 1 !== MAC_LENGTH) return undefined
  const text = signed.slice(dot + 1)
  const mac = fromBase64Url(text)
  if (mac?.length !== MAC_BYTES || toBase64Url(mac) !== text) return undefined
  return { value: signed.slice(0, dot), mac }
}

/** The value of a cookie signed for `name` under one of `secrets`, else `undefined`; `crypto.subtle.verify` compares the MACs in constant time. */
export async function verifyCookieValue(
  name: string,
  signed: string,
  secrets: readonly string[],
): Promise<string | undefined> {
  const parts = parseSignedCookie(signed)
  if (!parts) return undefined
  const data = encoder.encode(`${name}=${parts.value}`)
  for (const secret of secrets)
    if (await crypto.subtle.verify("HMAC", await macKey(secret), parts.mac, data)) return parts.value
  return undefined
}
