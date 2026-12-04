import { useLogger, type HamurEvent } from "./event.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const NONCE = /^[A-Za-z0-9+/_-]{22,}={0,2}$/

/** 16 random bytes as base64, for `event.context.nonce` and the app's `script-src 'nonce-…'`. */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

let warned = false

/** The CSP nonce the app put in `event.context.nonce`, or `undefined`; a value that is not base64 of at least 128 bits is ignored with one warning per process. */
export function requestNonce(event: HamurEvent): string | undefined {
  const value = event.context.nonce
  if (value === undefined) return undefined
  if (typeof value === "string" && NONCE.test(value)) return value
  if (!warned) {
    warned = true
    useLogger(event)
      .child({ name: "hamur" })
      .warn(
        diagnostic(
          "HAMUR_W2034",
          "event.context.nonce is not a base64 string of at least 22 characters; no nonce is written",
        ),
      )
  }
  return undefined
}
