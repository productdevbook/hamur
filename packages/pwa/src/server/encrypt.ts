export const RECORD_SIZE = 4096
export const MAX_PAYLOAD = 3993
const SALT_BYTES = 16
const KEY_BYTES = 65
const HEADER_BYTES = SALT_BYTES + 4 + 1 + KEY_BYTES
const DELIMITER = 0x02
const P256 = { name: "ECDH", namedCurve: "P-256" } as const

const encoder = new TextEncoder()
const KEY_INFO = encoder.encode("WebPush: info\x00")
const CEK_INFO = encoder.encode("Content-Encoding: aes128gcm\x00")
const NONCE_INFO = encoder.encode("Content-Encoding: nonce\x00")

export interface SenderKeys {
  publicKey: Uint8Array<ArrayBuffer>
  privateKey: CryptoKey
}

function concat(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8))
}

/** A P-256 public key from its 65-byte uncompressed point, or `undefined` when the bytes are not a point of the curve. */
export async function importPublicKey(point: Uint8Array<ArrayBuffer> | undefined): Promise<CryptoKey | undefined> {
  if (!point || point.length !== KEY_BYTES || point[0] !== 0x04) return undefined
  try {
    return await crypto.subtle.importKey("raw", point, P256, false, [])
  } catch {
    return undefined
  }
}

export async function senderKeys(): Promise<SenderKeys> {
  const pair = (await crypto.subtle.generateKey(P256, false, ["deriveBits"])) as CryptoKeyPair
  return {
    publicKey: new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
    privateKey: pair.privateKey,
  }
}

/**
 * RFC 8291 §3.4 over RFC 8188 `aes128gcm`: one record of `rs` 4096, the body `salt | rs | idlen | keyid | record` where `keyid`
 * is the sender's public point. `sender` and `salt` are fresh per message unless a test fixes them.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  receiver: { publicKey: Uint8Array<ArrayBuffer>; key: CryptoKey; auth: Uint8Array<ArrayBuffer> },
  sender?: SenderKeys,
  salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(SALT_BYTES)),
): Promise<Uint8Array<ArrayBuffer>> {
  const own = sender ?? (await senderKeys())
  const secret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: receiver.key }, own.privateKey, 256),
  )
  const ikm = await hkdf(receiver.auth, secret, concat(KEY_INFO, receiver.publicKey, own.publicKey), 32)
  const cek = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, CEK_INFO, 16), "AES-GCM", false, ["encrypt"])
  const nonce = await hkdf(salt, ikm, NONCE_INFO, 12)
  // RFC 8291 §4: the single record is the last one, so its padding delimiter is 0x02 (RFC 8188 §2), with no padding after it.
  const record = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, cek, concat(plaintext, Uint8Array.of(DELIMITER))),
  )
  const header = new Uint8Array(HEADER_BYTES)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(SALT_BYTES, RECORD_SIZE)
  header[SALT_BYTES + 4] = KEY_BYTES
  header.set(own.publicKey, SALT_BYTES + 5)
  return concat(header, record)
}
