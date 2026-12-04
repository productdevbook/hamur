import { decodeCBORItem } from "./cbor.ts"

export const UP = 0x01
export const UV = 0x04
export const BE = 0x08
export const BS = 0x10
export const AT = 0x40
export const ED = 0x80

const HEADER = 37

export interface AuthenticatorData {
  rpIdHash: Uint8Array
  flags: number
  signCount: number
  /** With AT: the attested credential (WebAuthn L3 §6.5.2), its key still COSE. */
  credential?: { id: Uint8Array; publicKey: unknown }
}

/** WebAuthn L3 §6.1: the fixed header of authenticator data; `undefined` when it is shorter than 37 bytes. */
export function readHeader(bytes: Uint8Array): AuthenticatorData | undefined {
  if (bytes.length < HEADER) return undefined
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { rpIdHash: bytes.subarray(0, 32), flags: bytes[32]!, signCount: view.getUint32(33) }
}

/** WebAuthn L3 §6.1 of a registration: the header, the attested credential when AT is set, and the extensions when ED is, with nothing after them; throws when malformed. */
export function parseAuthenticatorData(bytes: Uint8Array): AuthenticatorData {
  const data = readHeader(bytes)
  if (!data) throw new RangeError("authenticator data is shorter than 37 bytes")
  let at = HEADER
  if (data.flags & AT) {
    if (at + 18 > bytes.length) throw new RangeError("attested credential data is cut short")
    const size = (bytes[at + 16]! << 8) | bytes[at + 17]!
    at += 18
    if (at + size > bytes.length) throw new RangeError("credential id runs past the authenticator data")
    const id = bytes.slice(at, at + size)
    at += size
    const key = decodeCBORItem(bytes, at)
    at = key.end
    data.credential = { id, publicKey: key.value }
  }
  if (data.flags & ED) {
    const extensions = decodeCBORItem(bytes, at)
    if (!(extensions.value instanceof Map)) throw new TypeError("authenticator extensions are not a map")
    at = extensions.end
  }
  if (at !== bytes.length) throw new RangeError("authenticator data has bytes after its fields")
  return data
}
