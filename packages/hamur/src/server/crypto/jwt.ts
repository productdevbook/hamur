import { createError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2418 } from "../../shared/diagnostics/server/HAMUR_E2418.ts"
import { HAMUR_E2419 } from "../../shared/diagnostics/server/HAMUR_E2419.ts"
import { HAMUR_E2420 } from "../../shared/diagnostics/server/HAMUR_E2420.ts"
import { HAMUR_E2421 } from "../../shared/diagnostics/server/HAMUR_E2421.ts"
import { HAMUR_E2422 } from "../../shared/diagnostics/server/HAMUR_E2422.ts"
import { HAMUR_E2423 } from "../../shared/diagnostics/server/HAMUR_E2423.ts"
import { getCookie } from "../cookie.ts"
import { useLogger, type HamurEvent } from "../event.ts"
import { assertStaticRead, requestHeaders } from "../static-guard.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"
import { isJWKSOptions, jwksKeys, jwksSource, type JWKSOptions } from "./jwks.ts"
import {
  algorithmOption,
  byKid,
  checkKeyForm,
  JWTError,
  keyFor,
  signBytes,
  verifyBytes,
  type JWTAlgorithm,
  type JWTKey,
} from "./jws.ts"

export { JWTError } from "./jws.ts"
export type { JWTAlgorithm, JWTErrorCode, JWTKey } from "./jws.ts"

export interface JWTPayload {
  iss?: string
  sub?: string
  aud?: string | string[]
  exp?: number
  nbf?: number
  iat?: number
  jti?: string
  [claim: string]: unknown
}

export interface SignJWTOptions {
  alg: JWTAlgorithm
  /** Seconds from now. */
  expiresIn?: number
  /** Seconds from now. */
  notBefore?: number
  issuer?: string
  audience?: string | string[]
  subject?: string
  kid?: string
  /** `true` writes 16 random bytes in base64url. */
  jti?: boolean | string
  /** Default `"JWT"`. */
  typ?: string
}

export interface VerifyJWTOptions {
  algorithms: JWTAlgorithm[]
  issuer?: string | string[]
  audience?: string | string[]
  subject?: string
  /** Seconds, default 0. */
  clockTolerance?: number
  /** Seconds since `iat`. */
  maxAge?: number
  requiredClaims?: string[]
  typ?: string
}

export type VerifyJWTKey = JWTKey | JWTKey[] | JWKSOptions

export interface RequireJWTOptions extends VerifyJWTOptions {
  key: VerifyJWTKey
  /** A cookie read when there is no `authorization: Bearer` header. */
  cookie?: string
}

const MAX_TOKEN = 16 * 1024
const encoder = new TextEncoder()
const decoder = new TextDecoder("utf-8", { fatal: true })

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function finiteSeconds(value: unknown, name: string, caller: string): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== "number" || !Number.isFinite(value)) throw new DiagnosticError(HAMUR_E2418, { caller, name })
  return value
}

const CLAIM_OPTIONS = [
  ["exp", "expiresIn"],
  ["nbf", "notBefore"],
  ["iss", "issuer"],
  ["aud", "audience"],
  ["sub", "subject"],
  ["jti", "jti"],
] as const

/** RFC 7519 §7.1: a compact JWS with the claims as its payload. */
export async function signJWT(payload: JWTPayload, key: JWTKey, options: SignJWTOptions): Promise<string> {
  if (!isObject(payload)) throw new DiagnosticError(HAMUR_E2419, {})
  const alg = algorithmOption(options?.alg, "signJWT")
  for (const [claim, option] of CLAIM_OPTIONS) {
    if (payload[claim] !== undefined && options[option] !== undefined && options[option] !== false)
      throw new DiagnosticError(HAMUR_E2420, { claim, option })
  }
  const expiresIn = finiteSeconds(options.expiresIn, "expiresIn", "signJWT")
  const notBefore = finiteSeconds(options.notBefore, "notBefore", "signJWT")
  const cryptoKey = await keyFor(key, alg, "sign")
  if (!cryptoKey) throw new DiagnosticError(HAMUR_E2421, { alg })
  const now = Math.floor(Date.now() / 1000)
  const claims: JWTPayload = { iat: now, ...payload }
  if (expiresIn !== undefined) claims.exp = now + expiresIn
  if (notBefore !== undefined) claims.nbf = now + notBefore
  if (options.issuer !== undefined) claims.iss = options.issuer
  if (options.audience !== undefined) claims.aud = options.audience
  if (options.subject !== undefined) claims.sub = options.subject
  if (options.jti === true) claims.jti = toBase64Url(crypto.getRandomValues(new Uint8Array(16)))
  else if (typeof options.jti === "string") claims.jti = options.jti
  const header = { alg, typ: options.typ ?? "JWT", ...(options.kid !== undefined ? { kid: options.kid } : {}) }
  const input = `${toBase64Url(encoder.encode(JSON.stringify(header)))}.${toBase64Url(encoder.encode(JSON.stringify(claims)))}`
  return `${input}.${toBase64Url(await signBytes(alg, cryptoKey, encoder.encode(input)))}`
}

interface Decoded {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  input: Uint8Array<ArrayBuffer>
  signature: Uint8Array<ArrayBuffer>
}

/** The canonical base64url bytes of a part: another spelling of the same bytes is a changed token. */
function part(text: string): Uint8Array<ArrayBuffer> {
  const bytes = fromBase64Url(text)
  if (!bytes || toBase64Url(bytes) !== text) throw new JWTError("malformed", "a part is not base64url")
  return bytes
}

function jsonObject(bytes: Uint8Array, name: string): Record<string, unknown> {
  let value: unknown
  try {
    value = JSON.parse(decoder.decode(bytes))
  } catch {
    throw new JWTError("malformed", `the ${name} is not UTF-8 JSON`)
  }
  if (!isObject(value)) throw new JWTError("malformed", `the ${name} is not a JSON object`)
  return value
}

function decode(token: unknown): Decoded {
  if (typeof token !== "string") throw new JWTError("malformed", "the token is not a string")
  if (token.length > MAX_TOKEN) throw new JWTError("malformed", "the token is over 16 KB")
  const parts = token.split(".")
  if (parts.length !== 3) throw new JWTError("malformed", "the token does not have three parts")
  const [header, payload, signature] = parts as [string, string, string]
  return {
    header: jsonObject(part(header), "header"),
    payload: jsonObject(part(payload), "payload"),
    input: encoder.encode(`${header}.${payload}`),
    signature: part(signature),
  }
}

function verifyOptions(options: VerifyJWTOptions | undefined): { algorithms: JWTAlgorithm[]; tolerance: number } {
  const given = options?.algorithms
  if (!options || !Array.isArray(given) || given.length === 0) throw new DiagnosticError(HAMUR_E2422, {})
  const algorithms = given.map((alg) => algorithmOption(alg, "verifyJWT"))
  const tolerance = options.clockTolerance ?? 0
  if (typeof tolerance !== "number" || !(tolerance >= 0) || !Number.isFinite(tolerance))
    throw new DiagnosticError(HAMUR_E2423, { option: "clockTolerance" })
  if (
    options.maxAge !== undefined &&
    (typeof options.maxAge !== "number" || !(options.maxAge >= 0) || !Number.isFinite(options.maxAge))
  )
    throw new DiagnosticError(HAMUR_E2423, { option: "maxAge" })
  return { algorithms, tolerance }
}

/** A key too small for, or not importable under, the algorithm the token names is a failed verification, never a 500: the token picks `alg`. */
async function verificationKey(key: JWTKey, alg: JWTAlgorithm): Promise<CryptoKey | undefined> {
  try {
    return await keyFor(key, alg, "verify")
  } catch (error) {
    if (error instanceof DiagnosticError) throw new JWTError("key", error.text.replace(/^JWT (key: )?/, ""))
    if (error instanceof TypeError) throw new JWTError("key", error.message.replace(/^JWT (key: )?/, ""))
    throw error
  }
}

async function verificationKeys(
  key: VerifyJWTKey,
  alg: JWTAlgorithm,
  kid: string | undefined,
  jwks: { uri: string; ttl: number } | undefined,
): Promise<CryptoKey[]> {
  if (jwks) return jwksKeys(jwks, alg, kid)
  if (!Array.isArray(key)) {
    const single = await verificationKey(key as JWTKey, alg)
    if (!single) throw new JWTError("algorithm", `the key does not fit ${alg}`)
    return [single]
  }
  const keys: CryptoKey[] = []
  for (const entry of byKid(key, kid, (k) =>
    isObject(k) && !(typeof CryptoKey !== "undefined" && k instanceof CryptoKey) ? k.kid : undefined,
  )) {
    const fitting = await verificationKey(entry, alg)
    if (fitting) keys.push(fitting)
  }
  if (!keys.length)
    throw new JWTError("key", kid === undefined ? `no key fits ${alg}` : `no key has the token's kid and fits ${alg}`)
  return keys
}

const normalType = (typ: string) => typ.toLowerCase().replace(/^application\//, "")

function audiences(aud: unknown): unknown[] {
  return Array.isArray(aud) ? aud : [aud]
}

function checkClaims(
  payload: Record<string, unknown>,
  header: Record<string, unknown>,
  options: VerifyJWTOptions,
  tolerance: number,
): void {
  for (const claim of ["exp", "nbf", "iat"]) {
    const value = payload[claim]
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value)))
      throw new JWTError("malformed", `${claim} is not a number`)
  }
  const now = Date.now() / 1000
  const { exp, nbf, iat } = payload as { exp?: number; nbf?: number; iat?: number }
  if (exp !== undefined && now >= exp + tolerance) throw new JWTError("expired", "exp has passed")
  if (nbf !== undefined && now < nbf - tolerance) throw new JWTError("not_before", "nbf is in the future")
  if (options.maxAge !== undefined) {
    if (iat === undefined) throw new JWTError("claim", "iat is required with maxAge")
    if (iat > now + tolerance) throw new JWTError("claim", "iat is in the future")
    if (now - iat > options.maxAge + tolerance) throw new JWTError("expired", "iat is older than maxAge")
  }
  if (options.issuer !== undefined) {
    const issuers = Array.isArray(options.issuer) ? options.issuer : [options.issuer]
    if (typeof payload.iss !== "string" || !issuers.includes(payload.iss))
      throw new JWTError("issuer", "iss is not an accepted issuer")
  }
  if (options.audience === undefined) {
    if (payload.aud !== undefined) throw new JWTError("audience", "the token has aud and no audience option was given")
  } else {
    const accepted = Array.isArray(options.audience) ? options.audience : [options.audience]
    if (!audiences(payload.aud).some((aud) => typeof aud === "string" && accepted.includes(aud)))
      throw new JWTError("audience", "aud names no accepted audience")
  }
  if (options.subject !== undefined && payload.sub !== options.subject)
    throw new JWTError("subject", "sub is not the expected subject")
  for (const claim of options.requiredClaims ?? []) {
    if (payload[claim] === undefined) throw new JWTError("claim", `the claim ${claim} is required`)
  }
  if (
    options.typ !== undefined &&
    (typeof header.typ !== "string" || normalType(header.typ) !== normalType(options.typ))
  )
    throw new JWTError("type", "typ is not the expected type")
}

/** RFC 7519 §7.2 and RFC 8725: the claims of a token signed with an allowed algorithm by `key`, whose dates and claims pass `options`. */
export async function verifyJWT<T extends JWTPayload = JWTPayload>(
  token: string,
  key: VerifyJWTKey,
  options: VerifyJWTOptions,
): Promise<T> {
  const { algorithms, tolerance } = verifyOptions(options)
  const jwks = isJWKSOptions(key) ? jwksSource(key) : undefined
  if (!jwks) for (const entry of Array.isArray(key) ? key : [key]) checkKeyForm(entry)
  const { header, payload, input, signature } = decode(token)
  const alg = header.alg
  if (!algorithms.includes(alg as JWTAlgorithm))
    throw new JWTError(
      "algorithm",
      typeof alg === "string" ? "alg is not an accepted algorithm" : "the header has no alg",
    )
  if ("crit" in header || "b64" in header)
    throw new JWTError("malformed", "the header has crit or b64, which no extension here understands")
  if (header.kid !== undefined && typeof header.kid !== "string") throw new JWTError("malformed", "kid is not a string")
  const keys = await verificationKeys(key, alg as JWTAlgorithm, header.kid as string | undefined, jwks)
  if (!(await verifyBytes(alg as JWTAlgorithm, keys, input, signature)))
    throw new JWTError("signature", "the signature does not verify")
  checkClaims(payload, header, options, tolerance)
  return payload as T
}

function bearerToken(event: HamurEvent): string | undefined {
  assertStaticRead(event, 'the header "authorization"')
  const match = /^bearer(?: +(.*))?$/i.exec(requestHeaders(event.request).get("authorization")?.trim() ?? "")
  return match ? (match[1] ?? "") : undefined
}

/** The claims of the request's bearer token (or the cookie `options.cookie`); else a 401 with `WWW-Authenticate: Bearer`. */
export async function requireJWT<T extends JWTPayload = JWTPayload>(
  event: HamurEvent,
  options: RequireJWTOptions,
): Promise<T> {
  const { key, cookie, ...verify } = options
  const token = bearerToken(event) ?? (cookie === undefined ? undefined : getCookie(event, cookie))
  if (token === undefined) {
    event.response.headers.set("www-authenticate", "Bearer")
    throw createError({ status: 401, message: "Unauthorized" })
  }
  try {
    return await verifyJWT<T>(token, key, verify)
  } catch (error) {
    if (!(error instanceof JWTError)) throw error
    useLogger(event).debug(`requireJWT refused a token: ${error.code}`)
    event.response.headers.set("www-authenticate", 'Bearer error="invalid_token"')
    throw createError({ status: 401, message: "Unauthorized" })
  }
}
