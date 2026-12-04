import { toBase64Url } from "hamur/server/internal"

/** COSE algorithms the options offer, in order of preference: EdDSA (Ed25519), Ed25519 (RFC 9864), ES256, RS256. */
export type WebAuthnAlgorithm = -8 | -19 | -7 | -257
export const ALGORITHMS: readonly WebAuthnAlgorithm[] = [-8, -19, -7, -257]

const MIN_RSA_BYTES = 256

const bytesOf = (value: unknown, size?: number): Uint8Array | undefined =>
  value instanceof Uint8Array && (size === undefined || value.length === size) ? value : undefined

/** The JWK of a COSE public key (RFC 9053) whose `alg` is offered and whose `kty` and `crv` fit it; `undefined` otherwise. */
export function coseToJWK(key: unknown): { algorithm: WebAuthnAlgorithm; jwk: JsonWebKey } | undefined {
  if (!(key instanceof Map)) return undefined
  const algorithm = key.get(3)
  const kty = key.get(1)
  if (algorithm === -7) {
    const x = bytesOf(key.get(-2), 32)
    const y = bytesOf(key.get(-3), 32)
    if (kty !== 2 || key.get(-1) !== 1 || !x || !y) return undefined
    return { algorithm, jwk: { kty: "EC", crv: "P-256", x: toBase64Url(x), y: toBase64Url(y) } }
  }
  if (algorithm === -8 || algorithm === -19) {
    const x = bytesOf(key.get(-2), 32)
    if (kty !== 1 || key.get(-1) !== 6 || !x) return undefined
    return { algorithm, jwk: { kty: "OKP", crv: "Ed25519", x: toBase64Url(x) } }
  }
  if (algorithm === -257) {
    const n = bytesOf(key.get(-1))
    const e = bytesOf(key.get(-2))
    if (kty !== 3 || !n || !e || n.length < MIN_RSA_BYTES || n[0] === 0 || e.length === 0 || e.length > 8)
      return undefined
    return { algorithm, jwk: { kty: "RSA", n: toBase64Url(n), e: toBase64Url(e) } }
  }
  return undefined
}

function importParams(algorithm: WebAuthnAlgorithm): EcKeyImportParams | RsaHashedImportParams | Algorithm {
  if (algorithm === -7) return { name: "ECDSA", namedCurve: "P-256" }
  if (algorithm === -257) return { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
  return { name: "Ed25519" }
}

function verifyParams(algorithm: WebAuthnAlgorithm): EcdsaParams | Algorithm {
  if (algorithm === -7) return { name: "ECDSA", hash: "SHA-256" }
  if (algorithm === -257) return { name: "RSASSA-PKCS1-v1_5" }
  return { name: "Ed25519" }
}

/** The verifying key of a credential; throws when the JWK does not import. */
export function importJWK(jwk: JsonWebKey, algorithm: WebAuthnAlgorithm): Promise<CryptoKey> {
  return crypto.subtle.importKey("jwk", jwk, importParams(algorithm), false, ["verify"])
}

/**
 * An ES256 signature as WebAuthn sends it, ASN.1 DER `SEQUENCE { INTEGER r, INTEGER s }`, as the 64 bytes `r || s` Web Crypto
 * verifies; `undefined` for anything but a minimal DER encoding of two positive integers of at most 32 bytes.
 */
export function derToRaw(der: Uint8Array): Uint8Array<ArrayBuffer> | undefined {
  if (der.length < 8 || der[0] !== 0x30 || der[1] !== der.length - 2) return undefined
  const raw = new Uint8Array(64)
  let at = 2
  for (const half of [0, 1]) {
    if (der[at] !== 0x02) return undefined
    const size = der[at + 1]
    at += 2
    if (size === undefined || size < 1 || size > 33 || at + size > der.length) return undefined
    let integer = der.subarray(at, at + size)
    at += size
    if (integer[0]! & 0x80) return undefined
    if (integer.length > 1 && integer[0] === 0 && !(integer[1]! & 0x80)) return undefined
    if (integer.length === 33) {
      if (integer[0] !== 0) return undefined
      integer = integer.subarray(1)
    }
    raw.set(integer, half * 32 + 32 - integer.length)
  }
  return at === der.length ? raw : undefined
}

/** Whether `signature` by the credential key verifies over `data`; an ES256 signature is converted from DER first. */
export async function verifySignature(
  key: CryptoKey,
  algorithm: WebAuthnAlgorithm,
  signature: Uint8Array,
  data: Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  const given = algorithm === -7 ? derToRaw(signature) : new Uint8Array(signature)
  if (!given) return false
  try {
    return await crypto.subtle.verify(verifyParams(algorithm), key, given, data)
  } catch {
    return false
  }
}
