import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2253 } from "../../shared/diagnostics/server/HAMUR_E2253.ts"
import { HAMUR_E2254 } from "../../shared/diagnostics/server/HAMUR_E2254.ts"
import { HAMUR_E2255 } from "../../shared/diagnostics/server/HAMUR_E2255.ts"
import { HAMUR_E2256 } from "../../shared/diagnostics/server/HAMUR_E2256.ts"
import { HAMUR_E2257 } from "../../shared/diagnostics/server/HAMUR_E2257.ts"
import { HAMUR_E2258 } from "../../shared/diagnostics/server/HAMUR_E2258.ts"
import { HAMUR_E2259 } from "../../shared/diagnostics/server/HAMUR_E2259.ts"
import { fromBase64Url, toBase64Url } from "./base64url.ts"

export type JWTAlgorithm =
  | "HS256"
  | "HS384"
  | "HS512"
  | "RS256"
  | "RS384"
  | "RS512"
  | "PS256"
  | "PS384"
  | "PS512"
  | "ES256"
  | "ES384"
  | "Ed25519"
  | "EdDSA"

/** A JWK with its RFC 7517 §4.5 `kid`, which the DOM `JsonWebKey` type leaves out. */
export type JWK = JsonWebKey & { kid?: string }

/** A string or bytes is an HMAC secret, never anything else. */
export type JWTKey = CryptoKey | JsonWebKey | string | Uint8Array

export type JWTErrorCode =
  | "malformed"
  | "algorithm"
  | "key"
  | "signature"
  | "expired"
  | "not_before"
  | "issuer"
  | "audience"
  | "subject"
  | "claim"
  | "type"

export class JWTError extends Error {
  readonly code: JWTErrorCode

  constructor(code: JWTErrorCode, detail: string) {
    super(`JWT ${code}: ${detail}`)
    this.name = "JWTError"
    this.code = code
  }
}

type Hash = "SHA-256" | "SHA-384" | "SHA-512"

interface Spec {
  family: "HS" | "RS" | "PS" | "ES" | "Ed"
  hash: Hash
  /** Bytes of the hash: the HMAC secret minimum, the PSS salt, half an ECDSA signature. */
  size: number
  curve?: "P-256" | "P-384"
}

const SHA = { 256: ["SHA-256", 32], 384: ["SHA-384", 48], 512: ["SHA-512", 64] } as const
const spec = (family: Spec["family"], bits: 256 | 384 | 512, curve?: Spec["curve"]): Spec => ({
  family,
  hash: SHA[bits][0],
  size: SHA[bits][1],
  ...(curve ? { curve } : {}),
})

const SPECS: Record<JWTAlgorithm, Spec> = {
  HS256: spec("HS", 256),
  HS384: spec("HS", 384),
  HS512: spec("HS", 512),
  RS256: spec("RS", 256),
  RS384: spec("RS", 384),
  RS512: spec("RS", 512),
  PS256: spec("PS", 256),
  PS384: spec("PS", 384),
  PS512: spec("PS", 512),
  ES256: spec("ES", 256, "P-256"),
  ES384: spec("ES", 384, "P-384"),
  Ed25519: spec("Ed", 512),
  EdDSA: spec("Ed", 512),
}

const MIN_RSA_BITS = 2048

export const isJWTAlgorithm = (value: unknown): value is JWTAlgorithm =>
  typeof value === "string" && Object.hasOwn(SPECS, value)

/** `alg` checked as an option of `caller`: one of the algorithms above, never `none`. */
export function algorithmOption(value: unknown, caller: string): JWTAlgorithm {
  if (isJWTAlgorithm(value)) return value
  throw new DiagnosticError(HAMUR_E2253, { caller, algorithm: String(JSON.stringify(value)) })
}

const IMPORT: Record<
  Spec["family"],
  (s: Spec) => RsaHashedImportParams | EcKeyImportParams | HmacImportParams | Algorithm
> = {
  HS: (s) => ({ name: "HMAC", hash: s.hash }),
  RS: (s) => ({ name: "RSASSA-PKCS1-v1_5", hash: s.hash }),
  PS: (s) => ({ name: "RSA-PSS", hash: s.hash }),
  ES: (s) => ({ name: "ECDSA", namedCurve: s.curve! }),
  Ed: () => ({ name: "Ed25519" }),
}

const OPERATION: Record<Spec["family"], (s: Spec) => AlgorithmIdentifier | RsaPssParams | EcdsaParams> = {
  HS: () => "HMAC",
  RS: () => "RSASSA-PKCS1-v1_5",
  PS: (s) => ({ name: "RSA-PSS", saltLength: s.size }),
  ES: (s) => ({ name: "ECDSA", hash: s.hash }),
  Ed: () => "Ed25519",
}

const KTY: Record<Spec["family"], string> = { HS: "oct", RS: "RSA", PS: "RSA", ES: "EC", Ed: "OKP" }

export type KeyUse = "sign" | "verify"

const encoder = new TextEncoder()

function secretTooShort(alg: JWTAlgorithm, s: Spec): TypeError {
  return new TypeError(`JWT ${alg} needs a secret of at least ${s.size} bytes`)
}

function rsaTooSmall(alg: JWTAlgorithm): TypeError {
  return new TypeError(`JWT ${alg} needs an RSA key of at least ${MIN_RSA_BITS} bits`)
}

/** Bits of a big-endian unsigned integer, leading zero bytes not counted. */
function integerBits(bytes: Uint8Array): number {
  let i = 0
  while (i < bytes.length && bytes[i] === 0) i++
  if (i === bytes.length) return 0
  return (bytes.length - i - 1) * 8 + (32 - Math.clz32(bytes[i]!))
}

const sameAlgorithm = (a: string, b: JWTAlgorithm) =>
  a === b || (SPECS[b].family === "Ed" && (a === "Ed25519" || a === "EdDSA"))

/** Whether a JWK's own `kty`, `crv`, `alg`, `use` and `key_ops` allow `alg` for `use`. */
export function jwkFits(jwk: JsonWebKey, alg: JWTAlgorithm, use: KeyUse): boolean {
  const s = SPECS[alg]
  if (jwk.kty !== KTY[s.family]) return false
  if (s.family === "ES" && jwk.crv !== s.curve) return false
  if (s.family === "Ed" && jwk.crv !== "Ed25519") return false
  if (jwk.alg !== undefined && !sameAlgorithm(jwk.alg, alg)) return false
  if (jwk.use !== undefined && jwk.use !== "sig") return false
  if (jwk.key_ops !== undefined && !(Array.isArray(jwk.key_ops) && jwk.key_ops.includes(use))) return false
  return true
}

const MEMBERS: Record<Spec["family"], { public: string[]; private: string[] }> = {
  HS: { public: ["k"], private: ["k"] },
  RS: { public: ["n", "e"], private: ["n", "e", "d", "p", "q", "dp", "dq", "qi"] },
  PS: { public: ["n", "e"], private: ["n", "e", "d", "p", "q", "dp", "dq", "qi"] },
  ES: { public: ["crv", "x", "y"], private: ["crv", "x", "y", "d"] },
  Ed: { public: ["crv", "x"], private: ["crv", "x", "d"] },
}

/** Only the key material: `alg`, `use`, `key_ops` and `ext` are checked by `jwkFits`, and each runtime reads them differently on import. */
function material(jwk: JsonWebKey, s: Spec, use: KeyUse): JsonWebKey {
  const out: Record<string, unknown> = { kty: jwk.kty }
  for (const name of MEMBERS[s.family][use === "sign" ? "private" : "public"]) {
    const value = (jwk as Record<string, unknown>)[name]
    if (value !== undefined) out[name] = value
  }
  return out as JsonWebKey
}

function bytesOf(value: unknown): Uint8Array | undefined {
  return typeof value === "string" ? fromBase64Url(value) : undefined
}

const F4 = [1, 0, 1]

/** RFC 7518 §3.3 leaves `e` open; 65537 is the only exponent accepted, as a small or even one makes forgery easy where a runtime does not refuse it. */
function isF4(bytes: Uint8Array | undefined): boolean {
  if (!bytes) return false
  let i = 0
  while (i < bytes.length && bytes[i] === 0) i++
  return bytes.length - i === F4.length && F4.every((byte, j) => bytes[i + j] === byte)
}

function badExponent(alg: JWTAlgorithm): TypeError {
  return new TypeError(`JWT ${alg} needs an RSA key with the public exponent 65537`)
}

/** The key sizes of a JWK for `alg`: an HMAC secret as long as the hash, an RSA modulus of 2048 bits and the exponent 65537. */
function checkJwkSize(jwk: JsonWebKey, alg: JWTAlgorithm, s: Spec): void {
  if (s.family === "HS") {
    const k = bytesOf(jwk.k)
    if (!k) throw new DiagnosticError(HAMUR_E2254, { kind: "oct", member: "k" })
    if (k.length < s.size) throw secretTooShort(alg, s)
  } else if (s.family === "RS" || s.family === "PS") {
    const n = bytesOf(jwk.n)
    if (!n) throw new DiagnosticError(HAMUR_E2254, { kind: "RSA", member: "n" })
    if (integerBits(n) < MIN_RSA_BITS) throw rsaTooSmall(alg)
    if (!isF4(bytesOf(jwk.e))) throw badExponent(alg)
  }
}

function cryptoKeyFits(key: CryptoKey, s: Spec): boolean {
  const algorithm = key.algorithm as KeyAlgorithm & { hash?: { name: string }; namedCurve?: string }
  switch (s.family) {
    case "HS":
      return algorithm.name === "HMAC" && algorithm.hash?.name === s.hash
    case "RS":
      return algorithm.name === "RSASSA-PKCS1-v1_5" && algorithm.hash?.name === s.hash
    case "PS":
      return algorithm.name === "RSA-PSS" && algorithm.hash?.name === s.hash
    case "ES":
      return algorithm.name === "ECDSA" && algorithm.namedCurve === s.curve
    case "Ed":
      return algorithm.name === "Ed25519"
  }
}

function checkCryptoKey(key: CryptoKey, alg: JWTAlgorithm, s: Spec, use: KeyUse): void {
  if (!key.usages.includes(use))
    throw new DiagnosticError(HAMUR_E2255, { caller: use === "sign" ? "signJWT" : "verifyJWT", use })
  if (s.family === "HS" && ((key.algorithm as HmacKeyAlgorithm).length ?? 0) < s.size * 8) throw secretTooShort(alg, s)
  if (s.family === "RS" || s.family === "PS") {
    const rsa = key.algorithm as RsaHashedKeyAlgorithm
    if (rsa.modulusLength < MIN_RSA_BITS) throw rsaTooSmall(alg)
    if (!isF4(rsa.publicExponent)) throw badExponent(alg)
  }
}

/** What any key must be whatever the token's algorithm: a CryptoKey, a JWK object, or an HMAC secret that is not a PEM key. */
export function checkKeyForm(key: unknown): asserts key is JWTKey {
  if (typeof key === "string") {
    if (/^\s*-----BEGIN /.test(key)) throw new DiagnosticError(HAMUR_E2256, {})
    return
  }
  if (typeof key !== "object" || key === null || Array.isArray(key)) throw new DiagnosticError(HAMUR_E2257, {})
}

function secretBytes(key: string | Uint8Array, alg: JWTAlgorithm, s: Spec): Uint8Array<ArrayBuffer> {
  const bytes = typeof key === "string" ? encoder.encode(key) : new Uint8Array(key)
  if (bytes.length < s.size) throw secretTooShort(alg, s)
  return bytes
}

const imported = new Map<string, Promise<CryptoKey>>()
const MAX_IMPORTED = 256

/** Imported keys by their content, so a key changed in place is imported again; the least recently used past 256 is dropped. */
function memo(content: string, make: () => Promise<CryptoKey>): Promise<CryptoKey> {
  let key = imported.get(content)
  if (key) {
    imported.delete(content)
    imported.set(content, key)
    return key
  }
  key = make()
  key.catch(() => imported.delete(content))
  imported.set(content, key)
  if (imported.size > MAX_IMPORTED) imported.delete(imported.keys().next().value!)
  return key
}

/**
 * The `CryptoKey` of `key` for `alg` and `use`, or `undefined` when the key is of another kind than `alg` (a string or bytes
 * is only ever an HMAC secret, a public key never one); a key of the right kind but too small throws `TypeError`.
 */
export async function keyFor(key: JWTKey, alg: JWTAlgorithm, use: KeyUse): Promise<CryptoKey | undefined> {
  checkKeyForm(key)
  const s = SPECS[alg]
  if (typeof key === "string" || key instanceof Uint8Array) {
    if (s.family !== "HS") return undefined
    const bytes = secretBytes(key, alg, s)
    return memo(`${alg}:${use}:raw:${toBase64Url(bytes)}`, () =>
      crypto.subtle.importKey("raw", bytes, IMPORT.HS(s), false, [use]),
    )
  }
  if (typeof CryptoKey !== "undefined" && key instanceof CryptoKey) {
    if (!cryptoKeyFits(key, s)) return undefined
    checkCryptoKey(key, alg, s, use)
    return key
  }
  const jwk = key as JsonWebKey
  if (!jwkFits(jwk, alg, use)) return undefined
  checkJwkSize(jwk, alg, s)
  if (use === "sign" && s.family !== "HS" && jwk.d === undefined) throw new DiagnosticError(HAMUR_E2258, {})
  const own = material(jwk, s, use)
  return memo(`${alg}:${use}:jwk:${JSON.stringify(own)}`, async () => {
    try {
      return await crypto.subtle.importKey("jwk", own, IMPORT[s.family](s), false, [use])
    } catch (error) {
      throw new DiagnosticError(HAMUR_E2259, { kty: String(jwk.kty), alg, reason: (error as Error).message })
    }
  })
}

/** The signature length `alg` produces, where it is fixed: ECDSA's raw `r || s` (RFC 7518 §3.4) and Ed25519. */
function signatureLength(s: Spec): number | undefined {
  if (s.family === "ES") return s.size * 2
  if (s.family === "Ed") return 64
  return undefined
}

export async function signBytes(
  alg: JWTAlgorithm,
  key: CryptoKey,
  input: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const s = SPECS[alg]
  return new Uint8Array(await crypto.subtle.sign(OPERATION[s.family](s), key, input))
}

/** Whether `signature` over `input` verifies under one of `keys`; an ECDSA signature that is not raw `r || s` (a DER one) never does. */
export async function verifyBytes(
  alg: JWTAlgorithm,
  keys: CryptoKey[],
  input: Uint8Array<ArrayBuffer>,
  signature: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  const s = SPECS[alg]
  const length = signatureLength(s)
  if (length !== undefined && signature.length !== length) return false
  for (const key of keys) {
    if (await crypto.subtle.verify(OPERATION[s.family](s), key, signature, input)) return true
  }
  return false
}

/** RFC 7515 §4.1.4: with a `kid`, the keys of that `kid`, else the keys without one; without a `kid`, every key. */
export function byKid<T>(keys: readonly T[], kid: string | undefined, kidOf: (key: T) => unknown): T[] {
  if (kid === undefined) return [...keys]
  const named = keys.filter((key) => kidOf(key) === kid)
  return named.length ? named : keys.filter((key) => kidOf(key) === undefined)
}
