const encoder = new TextEncoder()

/** Compares two strings (as UTF-8) or two byte arrays without an early exit on the first differing byte. */
export function timingSafeEqual(a: string, b: string): boolean
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean
export function timingSafeEqual(a: string | Uint8Array, b: string | Uint8Array): boolean {
  const left = typeof a === "string" ? encoder.encode(a) : a
  const right = typeof b === "string" ? encoder.encode(b) : b
  const length = Math.max(left.length, right.length)
  let diff = left.length ^ right.length
  for (let i = 0; i < length; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0)
  return diff === 0
}
