import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2424 } from "../../shared/diagnostics/server/HAMUR_E2424.ts"
import { HAMUR_E2425 } from "../../shared/diagnostics/server/HAMUR_E2425.ts"
import { HAMUR_E2426 } from "../../shared/diagnostics/server/HAMUR_E2426.ts"
import { HAMUR_E2427 } from "../../shared/diagnostics/server/HAMUR_E2427.ts"
import { HAMUR_E2428 } from "../../shared/diagnostics/server/HAMUR_E2428.ts"
import { HAMUR_E2429 } from "../../shared/diagnostics/server/HAMUR_E2429.ts"
import { HAMUR_E2431 } from "../../shared/diagnostics/server/HAMUR_E2431.ts"
import { HAMUR_E2432 } from "../../shared/diagnostics/server/HAMUR_E2432.ts"
import { parse, stringify } from "../../shared/serialize.ts"
import { useAppKey } from "./app-key.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"
import { derivedKey } from "./master-key.ts"

const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16
const MIN_PASSWORD = 32
const MAX_PASSWORDS = 8
const MAX_SEALED = 1024 * 1024
const VERSION = "2"
const DEFAULT_PURPOSE = "hamur-seal"
const PURPOSE = /^[\x21-\x7e]{1,128}$/
const SEAL_INFO = new TextEncoder().encode("hamur-seal")

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export interface SealOptions {
  /** At least 32 characters; a list of at most 8 rotates: the first seals, every entry opens. Default: the app key `HAMUR_KEY`. */
  password?: string | string[]
  /** Bound to the sealed value as AES-GCM additional data; `unseal` with another purpose gives `undefined`. Default `"hamur-seal"`. */
  purpose?: string
  /** Seconds until `unseal` gives `undefined`, a positive integer. */
  ttl?: number
}

export type UnsealOptions = Omit<SealOptions, "ttl">

/** The AES-GCM-256 key of one seal, HKDF over the secret's master key with the seal's salt and the use's `info`. */
export function aesKey(
  secret: string,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  return derivedKey(secret, salt, info, { name: "AES-GCM", length: 256 }, ["encrypt", "decrypt"])
}

/** `<version>.<salt>.<iv>.<AES-GCM ciphertext and tag>`, base64url, sealed under `secret`. */
export async function sealText(
  text: string,
  secret: string,
  version: string,
  info: Uint8Array<ArrayBuffer>,
  additionalData: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData },
    await aesKey(secret, salt, info),
    encoder.encode(text),
  )
  return [version, toBase64Url(salt), toBase64Url(iv), toBase64Url(new Uint8Array(ciphertext))].join(".")
}

const canonical = (text: string): Uint8Array<ArrayBuffer> | undefined => {
  const bytes = fromBase64Url(text)
  return bytes && toBase64Url(bytes) === text ? bytes : undefined
}

/** The text `sealText` sealed under one of `secrets` and `index`, the first that opens; `undefined` for anything else. */
export async function openText(
  sealed: string,
  secrets: readonly string[],
  version: string,
  info: Uint8Array<ArrayBuffer>,
  additionalData: Uint8Array<ArrayBuffer>,
  maxLength: number,
): Promise<{ text: string; index: number } | undefined> {
  if (typeof sealed !== "string" || sealed.length > maxLength) return undefined
  const parts = sealed.split(".")
  if (parts.length !== 4 || parts[0] !== version) return undefined
  const salt = canonical(parts[1]!)
  const iv = canonical(parts[2]!)
  const ciphertext = canonical(parts[3]!)
  if (salt?.length !== SALT_BYTES || iv?.length !== IV_BYTES || !ciphertext || ciphertext.length < TAG_BYTES)
    return undefined
  for (let index = 0; index < secrets.length; index++) {
    try {
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv, additionalData },
        await aesKey(secrets[index]!, salt, info),
        ciphertext,
      )
      return { text: decoder.decode(plain), index }
    } catch {
      continue
    }
  }
  return undefined
}

function checkPurpose(purpose: unknown, reserved: boolean): string {
  if (purpose === undefined) return DEFAULT_PURPOSE
  if (typeof purpose !== "string" || !PURPOSE.test(purpose)) throw new DiagnosticError(HAMUR_E2424, {})
  if (reserved && purpose !== DEFAULT_PURPOSE && purpose.toLowerCase().startsWith("hamur-"))
    throw new DiagnosticError(HAMUR_E2425, { purpose })
  return purpose
}

/** The given list under the rules, else which rule it breaks; omitted, the app key. */
function passwordsOf(password: unknown): readonly string[] | "few" | "many" {
  if (password === undefined) return useAppKey()
  const list: unknown[] =
    typeof password === "string" ? [password] : Array.isArray(password) ? Array.from(password) : []
  if (list.length > MAX_PASSWORDS) return "many"
  if (list.length === 0 || !list.every((entry) => typeof entry === "string" && entry.length >= MIN_PASSWORD))
    return "few"
  return list as string[]
}

/** A purpose `seal` refuses as Hamur's own: `sealFor` and `unsealFor` take only these. */
export type HamurPurpose = `hamur-${string}`

function checkHamurPurpose(purpose: unknown, name: "sealFor" | "unsealFor"): HamurPurpose {
  if (typeof purpose !== "string") throw new DiagnosticError(HAMUR_E2426, { name })
  if (!PURPOSE.test(purpose)) throw new DiagnosticError(HAMUR_E2424, {})
  if (purpose === DEFAULT_PURPOSE || !purpose.startsWith("hamur-"))
    throw new DiagnosticError(HAMUR_E2427, { name, purpose })
  return purpose as HamurPurpose
}

/** For Hamur's own packages: seals under a reserved purpose, which `seal` refuses. */
export async function sealFor(
  value: unknown,
  options: { purpose: HamurPurpose; ttl?: number; password?: string | string[] },
): Promise<string> {
  return sealWith(value, { ...options, purpose: checkHamurPurpose(options?.purpose, "sealFor") }, false)
}

/** For Hamur's own packages: opens what `sealFor` sealed under the same reserved purpose. */
export async function unsealFor<T = unknown>(
  sealed: string,
  options: { purpose: HamurPurpose; password?: string | string[] },
): Promise<T | undefined> {
  return unsealWith<T>(sealed, { ...options, purpose: checkHamurPurpose(options?.purpose, "unsealFor") }, false)
}

async function sealWith(value: unknown, options: SealOptions, reserved: boolean): Promise<string> {
  const purpose = checkPurpose(options.purpose, reserved)
  const { ttl } = options
  if (ttl !== undefined && !(Number.isSafeInteger(ttl) && ttl > 0 && Number.isSafeInteger(Date.now() + ttl * 1000)))
    throw new DiagnosticError(HAMUR_E2428, { name: "seal" })
  const passwords = passwordsOf(options.password)
  if (passwords === "few") throw new DiagnosticError(HAMUR_E2429, { name: "seal", min: MIN_PASSWORD })
  if (passwords === "many") throw new DiagnosticError(HAMUR_E2431, { name: "seal", max: MAX_PASSWORDS })
  const expiresAt = ttl === undefined ? 0 : Date.now() + ttl * 1000
  // the value is serialized on its own so a refused value's path starts at `value`
  const text = `[${expiresAt},${stringify(value, "value")}]`
  const sealed = await sealText(text, passwords[0]!, VERSION, SEAL_INFO, encoder.encode(purpose))
  if (sealed.length > MAX_SEALED) throw new DiagnosticError(HAMUR_E2432, {})
  return sealed
}

async function unsealWith<T>(sealed: string, options: UnsealOptions, reserved: boolean): Promise<T | undefined> {
  const purpose = checkPurpose(options.purpose, reserved)
  const passwords = passwordsOf(options.password)
  if (typeof passwords === "string") return undefined
  const opened = await openText(sealed, passwords, VERSION, SEAL_INFO, encoder.encode(purpose), MAX_SEALED)
  if (!opened) return undefined
  const match = /^\[(0|[1-9]\d{0,15}),([\s\S]*)\]$/.exec(opened.text)
  if (!match) return undefined
  const expiresAt = Number(match[1])
  if (expiresAt !== 0 && Date.now() >= expiresAt) return undefined
  try {
    return parse(match[2]!) as T
  } catch {
    return undefined
  }
}

/** Seals `value` (the serializer, so `Date`, `Map`, `Set` and `BigInt` round-trip) under the app key or `password`. */
export function seal(value: unknown, options: SealOptions = {}): Promise<string> {
  return sealWith(value, options, true)
}

/** The value `seal` sealed, or `undefined` for anything malformed, tampered with, expired, or sealed under no listed password or another purpose. */
export function unseal<T = unknown>(sealed: string, options: UnsealOptions = {}): Promise<T | undefined> {
  return unsealWith<T>(sealed, options, true)
}
