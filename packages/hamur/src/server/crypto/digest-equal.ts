import { timingSafeEqual } from "./timing-safe-equal.ts"

const encoder = new TextEncoder()

async function digest(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)))
}

/** Compares two strings through their SHA-256 digests, which have one length whatever the text, so neither the length nor the first wrong byte leaks. */
export async function digestEqual(given: string, expected: string): Promise<boolean> {
  return timingSafeEqual(await digest(given), await digest(expected))
}
