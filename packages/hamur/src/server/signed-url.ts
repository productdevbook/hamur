import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2270, HAMUR_E2292 } from "../shared/diagnostics/texts/server.ts"
import { useAppKey } from "./crypto/app-key.ts"
import { fromBase64Url, toBase64Url } from "./crypto/base64url.ts"
import { derivedKey } from "./crypto/master-key.ts"
import type { HamurEvent } from "./event.ts"

const DEFAULT_TTL = 3600
const MAC_BYTES = 32
const NO_SALT = new Uint8Array(0)
const ORIGIN = "http://hamur.invalid"
const encoder = new TextEncoder()

const MAX_KEYS = 1_000
/** The last keys used, the least recent first: a purpose may name one row of a table. */
const keys = new Map<string, Promise<CryptoKey>>()

/** HKDF over the app key's master key, salt empty, `info` `hamur-signed-url:<purpose>`, HMAC-SHA-256. */
function macKey(secret: string, purpose: string): Promise<CryptoKey> {
  const id = `${purpose}\0${secret}`
  let key = keys.get(id)
  if (key) {
    keys.delete(id)
    keys.set(id, key)
  } else {
    const info = encoder.encode(`hamur-signed-url:${purpose}`)
    key = derivedKey(secret, NO_SALT, info, { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign", "verify"])
    key.catch(() => keys.delete(id))
    if (keys.size >= MAX_KEYS) keys.delete(keys.keys().next().value!)
    keys.set(id, key)
  }
  return key
}

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/** The path and the query sorted by key (then by value, so repeated keys are canonical too), without `signature`. */
function signedText(pathname: string, query: URLSearchParams): Uint8Array<ArrayBuffer> {
  const pairs = [...query].filter(([key]) => key !== "signature")
  pairs.sort(([ak, av], [bk, bv]) => byCodeUnit(ak, bk) || byCodeUnit(av, bv))
  return encoder.encode(`${pathname}?${new URLSearchParams(pairs).toString()}`)
}

const MAX_EXPIRES = 999_999_999_999_999
const EXPIRES_PATTERN = /^[0-9]{1,15}$/

export async function signURL(path: string, options: { ttl?: number; purpose?: string } = {}): Promise<string> {
  const url = typeof path === "string" && path.startsWith("/") ? new URL(path, ORIGIN) : undefined
  if (url?.origin !== ORIGIN) throw new DiagnosticError(HAMUR_E2292, { path: String(path) })
  const ttl = options.ttl ?? DEFAULT_TTL
  const expires = Math.floor(Date.now() / 1000) + ttl
  if (!(Number.isSafeInteger(ttl) && ttl > 0 && expires <= MAX_EXPIRES))
    throw new DiagnosticError(HAMUR_E2270, { name: "signURL" })
  url.searchParams.delete("signature")
  url.searchParams.set("expires", String(expires))
  const key = await macKey(useAppKey()[0]!, options.purpose ?? "")
  const mac = await crypto.subtle.sign("HMAC", key, signedText(url.pathname, url.searchParams))
  url.searchParams.append("signature", toBase64Url(new Uint8Array(mac)))
  return `${url.pathname}${url.search}${url.hash}`
}

export async function verifySignedURL(event: HamurEvent, options: { purpose?: string } = {}): Promise<void> {
  if (!(await validSignature(event.url, options.purpose ?? "")))
    throw createError({ status: 403, message: "Invalid or expired link" })
}

/** The MAC of a link that is well formed and not expired, which says nothing yet of who signed it; `undefined` for any other URL. */
export function signatureOf(url: URL): Uint8Array<ArrayBuffer> | undefined {
  const signatures = url.searchParams.getAll("signature")
  const expires = url.searchParams.getAll("expires")
  if (signatures.length !== 1 || expires.length !== 1 || !EXPIRES_PATTERN.test(expires[0]!)) return undefined
  if (Number(expires[0]) <= Math.floor(Date.now() / 1000)) return undefined
  const mac = fromBase64Url(signatures[0]!)
  return mac?.length === MAC_BYTES && toBase64Url(mac) === signatures[0] ? mac : undefined
}

async function validSignature(url: URL, purpose: string): Promise<boolean> {
  const mac = signatureOf(url)
  if (!mac) return false
  const data = signedText(url.pathname, url.searchParams)
  for (const secret of useAppKey())
    if (await crypto.subtle.verify("HMAC", await macKey(secret, purpose), mac, data)) return true
  return false
}
