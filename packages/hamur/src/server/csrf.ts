import { createError } from "../app/error.ts"
import { readBody } from "./body.ts"
import { useAppKey } from "./crypto/app-key.ts"
import { derivedKey } from "./crypto/master-key.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { getCookie, setCookie } from "./cookie.ts"
import { useLogger, type HamurEvent } from "./event.ts"
import { isSession, storedSessionId, type Session } from "./session.ts"
import { getRequestURL } from "./utils.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2316 } from "../shared/diagnostics/server/HAMUR_E2316.ts"
import { HAMUR_E2317 } from "../shared/diagnostics/server/HAMUR_E2317.ts"
import { HAMUR_W2035 } from "../shared/diagnostics/server/HAMUR_W2035.ts"

export interface CsrfOptions {
  /** HMAC secret, at least 32 characters. Default: a key derived from the app key `HAMUR_KEY`. */
  secret?: string
  /** Body limit for reading the `_csrf` form field (default `server.maxBodySize`). */
  maxBodySize?: number
  /** `Secure` and the `__Host-` name; by default when the request URL (forwarded proto with `server.trustProxy`) is `https:`. */
  secure?: boolean
  /** The awaited `useSession` result; tokens are bound to its id (a new session is stored first). */
  session?: Pick<Session, "id">
}

/** Token lifetime, Bun.CSRF's default `expiresIn` and `maxAge`. */
export const CSRF_MAX_AGE = 86_400_000
export const CSRF_COOKIE = "hamur-csrf"
export const CSRF_HOST_COOKIE = "__Host-hamur-csrf"
export const CSRF_HEADER = "x-csrf-token"
export const CSRF_FIELD = "_csrf"

/** Issue times this far ahead of the clock are accepted (clock skew between instances). */
export const CSRF_CLOCK_SKEW = 60_000
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE", "QUERY"])
const BODY_LENGTH = 32
const TOKEN_LENGTH = 64
const TOKEN = /^[A-Za-z0-9_-]{86}$/
const encoder = new TextEncoder()

function base64url(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function fromBase64url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!TOKEN.test(text)) return undefined
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.length === TOKEN_LENGTH ? bytes : undefined
}

const keys = new Map<string, Promise<CryptoKey>>()

function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret)
  if (!key) {
    if (keys.size >= 256) keys.clear()
    key = crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
      "sign",
      "verify",
    ])
    key.catch(() => keys.delete(secret))
    keys.set(secret, key)
  }
  return key
}

const appKeys = new Map<string, Promise<CryptoKey>>()
const NO_SALT = new Uint8Array(0)
const CSRF_INFO = encoder.encode("hamur-csrf")

/** The HMAC key of `csrf` without a `secret`, HKDF over the app key's master key, salt empty, `info` `hamur-csrf`. */
function appCsrfKey(appKey: string): Promise<CryptoKey> {
  let key = appKeys.get(appKey)
  if (!key) {
    key = derivedKey(appKey, NO_SALT, CSRF_INFO, { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign", "verify"])
    key.catch(() => appKeys.delete(appKey))
    appKeys.set(appKey, key)
  }
  return key
}

async function mintWith(key: CryptoKey, expiresIn: number): Promise<string> {
  const token = new Uint8Array(TOKEN_LENGTH)
  const view = new DataView(token.buffer)
  view.setBigUint64(0, BigInt(Date.now()))
  crypto.getRandomValues(token.subarray(8, 24))
  view.setBigUint64(24, BigInt(expiresIn))
  const mac = await crypto.subtle.sign("HMAC", key, token.subarray(0, BODY_LENGTH))
  token.set(new Uint8Array(mac), BODY_LENGTH)
  return base64url(token)
}

async function verifyWith(keys: readonly CryptoKey[], token: string, maxAge: number): Promise<boolean> {
  const bytes = fromBase64url(token)
  if (!bytes) return false
  let signed = false
  for (const key of keys) {
    if (await crypto.subtle.verify("HMAC", key, bytes.subarray(BODY_LENGTH), bytes.subarray(0, BODY_LENGTH))) {
      signed = true
      break
    }
  }
  if (!signed) return false
  const view = new DataView(bytes.buffer)
  const issued = Number(view.getBigUint64(0))
  const expiresIn = Number(view.getBigUint64(24))
  const age = Date.now() - issued
  if (age < -CSRF_CLOCK_SKEW) return false
  if (expiresIn > 0 && age > expiresIn) return false
  return age <= maxAge
}

/**
 * Bun.CSRF's token without a session id: base64url of the issue time (ms, u64 big-endian), a 16-byte nonce,
 * `expiresIn` (ms, u64 big-endian) and HMAC-SHA-256 of those 32 bytes with the secret as key.
 */
export async function generateCsrfToken(secret: string, expiresIn = CSRF_MAX_AGE): Promise<string> {
  return mintWith(await hmacKey(secret), expiresIn)
}

/** Checks a token the way `Bun.CSRF.verify` does: signature, its own `expiresIn` (0 = none) and `maxAge`. */
export async function verifyCsrfToken(secret: string, token: string, maxAge = CSRF_MAX_AGE): Promise<boolean> {
  return verifyWith([await hmacKey(secret)], token, maxAge)
}

async function submittedToken(event: HamurEvent, maxBodySize: number | undefined): Promise<string | undefined> {
  const header = event.request.headers.get(CSRF_HEADER)
  if (header !== null) return header
  const type = event.request.headers.get("content-type")?.split(";")[0]!.trim().toLowerCase()
  if (type !== "application/x-www-form-urlencoded" && type !== "multipart/form-data") return undefined
  const body = await readBody<Record<string, unknown>>(event, { maxBodySize })
  const value = body && Object.hasOwn(body, CSRF_FIELD) ? body[CSRF_FIELD] : undefined
  return typeof value === "string" ? value : undefined
}

const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("")

/** The signing secret for a token bound to a session: hex of HMAC-SHA-256(secret, "hamur-csrf-session\0" + id). */
export async function sessionCsrfSecret(secret: string, sessionId: string): Promise<string> {
  return sessionSecret(await hmacKey(secret), sessionId)
}

async function sessionSecret(base: CryptoKey, sessionId: string): Promise<string> {
  return hex(await crypto.subtle.sign("HMAC", base, encoder.encode(`hamur-csrf-session\0${sessionId}`)))
}

/** The keys a token is signed (the first) and verified with: the base keys, or the keys of their session secrets. */
async function signingKeys(bases: readonly CryptoKey[], sessionId: string | undefined): Promise<CryptoKey[]> {
  if (sessionId === undefined) return [...bases]
  return Promise.all(bases.map(async (base) => hmacKey(await sessionSecret(base, sessionId))))
}

/** Stands for the app key in `answered`, so a given secret never equals it. */
const APP_KEY = Symbol("app key")

let warnedPlainHttp = false

/** The token `csrf` returned on an event, with the session id it is bound to and whether the request passed the check. */
const answered = new WeakMap<
  HamurEvent,
  { token: string; base: string | symbol; sessionId: string | undefined; checked: boolean }
>()

/**
 * Signed double-submit token, bound to `session` when given (stored first if new). Safe methods get the
 * token to embed: the cookie's while it verifies, else a new one set as the cookie. Unsafe methods need the same
 * valid token in the `x-csrf-token` header or the `_csrf` form field as in the cookie, else 403. With `Secure`
 * the cookie is `__Host-hamur-csrf` and a plain `hamur-csrf` cookie is ignored.
 */
export async function csrf(event: HamurEvent, options: CsrfOptions = {}): Promise<string> {
  const given = options?.secret
  if (given !== undefined && (typeof given !== "string" || given.length < 32))
    throw new DiagnosticError(HAMUR_E2316, {})
  const base = given ?? APP_KEY
  const bases = given === undefined ? await Promise.all(useAppKey().map(appCsrfKey)) : [await hmacKey(given)]
  const { session } = options
  if (session !== undefined && !isSession(session)) throw new DiagnosticError(HAMUR_E2317, {})
  // stored here so the id the token is bound to is the one the client keeps, whatever the handler does next
  if (session && storedSessionId(session) === undefined) await session.update({})
  const sessionId = session ? storedSessionId(session) : undefined
  const keys = await signingKeys(bases, sessionId)
  const secure = options.secure ?? getRequestURL(event).protocol === "https:"
  const name = secure ? CSRF_HOST_COOKIE : CSRF_COOKIE
  if (!secure && !warnedPlainHttp) {
    warnedPlainHttp = true
    useLogger(event).child({ name: "hamur" }).warn(diagnostic(HAMUR_W2035, {}))
  }
  const safe = SAFE_METHODS.has(event.method)
  const earlier = answered.get(event)
  // a session regenerated or cleared after this request passed the check gets a token bound to its new id
  if (earlier && earlier.base === base && (safe || earlier.checked)) {
    if (earlier.sessionId === sessionId) return earlier.token
    return mint(event, base, keys[0]!, sessionId, name, secure, earlier.checked)
  }
  const cookie = getCookie(event, name)
  const valid = cookie !== undefined && (await verifyWith(keys, cookie, CSRF_MAX_AGE))

  if (safe) {
    if (!valid) return mint(event, base, keys[0]!, sessionId, name, secure, false)
    answered.set(event, { token: cookie, base, sessionId, checked: false })
    return cookie
  }

  const sent = await submittedToken(event, options.maxBodySize)
  if (!valid || sent === undefined || !timingSafeEqual(sent, cookie)) {
    throw createError({ status: 403, message: "Invalid CSRF token" })
  }
  answered.set(event, { token: cookie, base, sessionId, checked: true })
  return cookie
}

async function mint(
  event: HamurEvent,
  base: string | symbol,
  key: CryptoKey,
  sessionId: string | undefined,
  name: string,
  secure: boolean,
  checked: boolean,
): Promise<string> {
  const token = await mintWith(key, CSRF_MAX_AGE)
  setCookie(event, name, token, { path: "/", sameSite: "lax", secure, maxAge: CSRF_MAX_AGE / 1000 })
  answered.set(event, { token, base, sessionId, checked })
  return token
}
