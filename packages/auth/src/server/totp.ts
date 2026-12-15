/// <reference path="../env.d.ts" />
import { singleUse } from "#hamur/auth/single-use"
import { hashPassword, useSiteConfig, useStorage, verifyPassword, type HamurEvent } from "hamur/server"
import { storageMountDriver, timingSafeEqual, toBase64Url, DiagnosticError } from "hamur/server/internal"
import { singleUseProblem } from "../single-use.ts"
import { HAMUR_E5110 } from "../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5130 } from "../diagnostics/HAMUR_E5130.ts"

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
const SECRET_BYTES = 20
const STEP = 30
const DIGITS = 6
const DEFAULT_WINDOW = 1
const MAX_WINDOW = 10
// a mark outlives every step any window can still accept
const MARK_TTL = (2 * MAX_WINDOW + 2) * STEP
const CODE = /^\d{6}$/

// 32 symbols, so a random byte masked to 5 bits picks one uniformly; no i, l, o or u to misread
const RECOVERY_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz"
const RECOVERY_LENGTH = 10
const DEFAULT_RECOVERY_COUNT = 10
const MAX_RECOVERY_COUNT = 100
const RECOVERY_CODE = /^[0-9a-hjkmnp-tv-z]{10}$/

export interface TotpOptions {
  /** The account the authenticator app lists, such as the user's email. */
  label: string
  /** Who the account is with; default `site.name`. */
  issuer?: string
}

export interface VerifyTotpOptions {
  /** Steps of 30 seconds accepted before and after the current one, an integer from 0 to 10; default 1. */
  window?: number
}

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

function base32Encode(bytes: Uint8Array): string {
  let out = ""
  let buffer = 0
  let bits = 0
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += BASE32[(buffer >> bits) & 31]
    }
  }
  if (bits > 0) out += BASE32[(buffer << (5 - bits)) & 31]
  return out
}

function base32Decode(text: string): Uint8Array<ArrayBuffer> | undefined {
  const clean = text.replace(/\s+/g, "").replace(/=+$/, "").toUpperCase()
  if (clean.length === 0) return undefined
  const out = new Uint8Array(Math.floor((clean.length * 5) / 8))
  let buffer = 0
  let bits = 0
  let at = 0
  for (const char of clean) {
    const value = BASE32.indexOf(char)
    if (value < 0) return undefined
    buffer = ((buffer << 5) | value) & 0xffff
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out[at++] = (buffer >> bits) & 0xff
    }
  }
  return out.length > 0 ? out : undefined
}

/** RFC 4226 §5.3: HMAC-SHA-1 of the 8-byte big-endian counter, dynamically truncated to `DIGITS` digits. */
async function hotp(key: CryptoKey, counter: number): Promise<string> {
  const message = new Uint8Array(8)
  new DataView(message.buffer).setBigUint64(0, BigInt(counter))
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, message))
  const offset = mac[19]! & 0x0f
  const binary = ((mac[offset]! & 0x7f) << 24) | (mac[offset + 1]! << 16) | (mac[offset + 2]! << 8) | mac[offset + 3]!
  return String(binary % 10 ** DIGITS).padStart(DIGITS, "0")
}

let singleUseChecked = false

/** At the first call the `session` mount must give an atomic increment. */
async function checkSingleUse(): Promise<void> {
  if (singleUseChecked) return
  const problem = singleUseProblem(DiagnosticError, await storageMountDriver("session"), {
    name: "verifyTotp",
    preset: singleUse.preset,
    dev: Boolean(import.meta.dev),
  })
  if (problem) throw problem
  singleUseChecked = true
}

/** A new secret of 20 random bytes in base32, and the `otpauth://totp/…` URI an authenticator app reads from a QR code. Seal the secret before you store it. */
export function createTotp(options: TotpOptions): { secret: string; uri: string } {
  const label = options?.label
  if (typeof label !== "string" || label.length === 0)
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createTotp label",
      expected: "a non-empty string",
      shown: shown(label),
    })
  if (options.issuer !== undefined && (typeof options.issuer !== "string" || options.issuer.length === 0))
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createTotp issuer",
      expected: "a non-empty string",
      shown: shown(options.issuer),
    })
  const issuer = options.issuer ?? useSiteConfig().name
  const secret = base32Encode(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)))
  const account = issuer ? `${encodeURIComponent(issuer)}:${encodeURIComponent(label)}` : encodeURIComponent(label)
  const query = `secret=${secret}${issuer ? `&issuer=${encodeURIComponent(issuer)}` : ""}&algorithm=SHA1&digits=${DIGITS}&period=${STEP}`
  return { secret, uri: `otpauth://totp/${account}?${query}` }
}

/**
 * Whether `code` is the RFC 6238 code (HMAC-SHA-1, 6 digits, 30 s) of `secret` for the current step or one within
 * `window` steps of it. A code is accepted once: its step is marked on the `session` mount (`totp:<SHA-256 of the key>:<step>`).
 */
export async function verifyTotp(
  event: HamurEvent,
  secret: string,
  code: string,
  options?: VerifyTotpOptions,
): Promise<boolean> {
  const window = options?.window ?? DEFAULT_WINDOW
  if (!Number.isInteger(window) || window < 0 || window > MAX_WINDOW)
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "verifyTotp window",
      expected: `an integer from 0 to ${MAX_WINDOW}`,
      shown: shown(window),
    })
  const keyBytes = typeof secret === "string" ? base32Decode(secret) : undefined
  if (!keyBytes)
    throw new DiagnosticError(HAMUR_E5130, {
      subject: "verifyTotp secret",
      expected: "base32, as createTotp returns it",
    })
  await checkSingleUse()
  if (typeof code !== "string" || !CODE.test(code)) return false
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"])
  const now = Math.floor(Date.now() / 1000 / STEP)
  let matched: number | undefined
  for (let offset = -window; offset <= window; offset++) {
    const step = now + offset
    if (timingSafeEqual(await hotp(key, step), code) && matched === undefined) matched = step
  }
  if (matched === undefined) return false
  const id = toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", keyBytes)))
  return (await useStorage("session").increment(`totp:${id}:${matched}`, 1, { ttl: MARK_TTL })) === 1
}

/** `count` new recovery codes of 10 characters to show the user once, and their `hashPassword` hashes to store. */
export async function createRecoveryCodes(
  count: number = DEFAULT_RECOVERY_COUNT,
): Promise<{ codes: string[]; hashes: string[] }> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_RECOVERY_COUNT)
    throw new DiagnosticError(HAMUR_E5110, {
      subject: "createRecoveryCodes count",
      expected: `an integer from 1 to ${MAX_RECOVERY_COUNT}`,
      shown: shown(count),
    })
  const codes = Array.from({ length: count }, () =>
    Array.from(crypto.getRandomValues(new Uint8Array(RECOVERY_LENGTH)), (byte) => RECOVERY_ALPHABET[byte & 31]).join(
      "",
    ),
  )
  return { codes, hashes: await Promise.all(codes.map((code) => hashPassword(code))) }
}

/** The index in `hashes` of the hash `code` matches, or -1; remove that hash from the user's list so the code works once. */
export async function matchRecoveryCode(code: string, hashes: readonly string[]): Promise<number> {
  const normalized = typeof code === "string" ? code.replace(/[\s-]+/g, "").toLowerCase() : ""
  if (!RECOVERY_CODE.test(normalized)) return -1
  for (const [index, hash] of hashes.entries()) {
    if (await verifyPassword(hash, normalized)) return index
  }
  return -1
}
