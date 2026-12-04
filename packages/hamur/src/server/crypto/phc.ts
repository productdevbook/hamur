const PHC_B64 = /^[A-Za-z0-9+/]*$/

/** PHC B64: RFC 4648 §4 base64 without padding. */
export function encodePhcB64(bytes: Uint8Array): string {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=+$/, "")
}

/** The bytes of a PHC B64 string, or `undefined` for padding, another alphabet or a length no encoder writes. */
export function decodePhcB64(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!PHC_B64.test(text) || text.length % 4 === 1) return undefined
  const binary = atob(text + "=".repeat((4 - (text.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return encodePhcB64(bytes) === text ? bytes : undefined
}
