import { signJWT } from "hamur/server"
import { toBase64Url } from "hamur/server/internal"

export const VAPID_LIFETIME = 12 * 60 * 60

export async function generateVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair
  const publicKey = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))
  const { d } = await crypto.subtle.exportKey("jwk", pair.privateKey)
  return { publicKey: toBase64Url(publicKey), privateKey: d! }
}

/** RFC 8292 §2 and §3: an ES256 JWT for the endpoint's origin, sent with the public key as `vapid t=<jwt>, k=<key>`. */
export async function vapidAuthorization(
  endpoint: URL,
  subject: string,
  publicKey: Uint8Array<ArrayBuffer>,
  privateKey: string,
): Promise<string> {
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x: toBase64Url(publicKey.subarray(1, 33)),
    y: toBase64Url(publicKey.subarray(33, 65)),
    d: privateKey,
  }
  const token = await signJWT({ aud: endpoint.origin, sub: subject }, jwk, { alg: "ES256", expiresIn: VAPID_LIFETIME })
  return `vapid t=${token}, k=${toBase64Url(publicKey)}`
}
