import { toBase64Url } from "hamur/server/internal"

const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" } as const
const encoder = new TextEncoder()
const part = (value: unknown): string => toBase64Url(encoder.encode(JSON.stringify(value)))

/** A new ES256 key for one flow's DPoP proofs (RFC 9449), as its private JWK. */
export async function createDPoPKey(): Promise<JsonWebKey> {
  const pair = (await crypto.subtle.generateKey(ALGORITHM, true, ["sign", "verify"])) as CryptoKeyPair
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", pair.privateKey)
  return { kty, crv, x, y, d }
}

/** RFC 9449 §4.2: a `dpop+jwt` proof for `method` and `url` (its query and fragment dropped), signed with `key`, with the server's `nonce` when it gave one. */
export async function dpopProof(key: JsonWebKey, method: string, url: string, nonce?: string): Promise<string> {
  const { kty, crv, x, y } = key
  const target = new URL(url)
  const header = { typ: "dpop+jwt", alg: "ES256", jwk: { kty, crv, x, y } }
  const payload = {
    jti: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
    htm: method,
    htu: `${target.origin}${target.pathname}`,
    iat: Math.floor(Date.now() / 1000),
    ...(nonce === undefined ? {} : { nonce }),
  }
  const input = `${part(header)}.${part(payload)}`
  const signing = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d: key.d }, ALGORITHM, false, ["sign"])
  const signature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signing, encoder.encode(input)),
  )
  return `${input}.${toBase64Url(signature)}`
}
