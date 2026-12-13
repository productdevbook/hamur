import { timingSafeEqual } from "hamur/server/internal"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6120 } from "hamur/diagnostics/og-image/HAMUR_E6120"
import { HAMUR_E6121 } from "hamur/diagnostics/og-image/HAMUR_E6121"

export const SECRET_NAME = "HAMUR_OG_SECRET"
const MIN_LENGTH = 32

let keyed: { secret: string; key: Promise<CryptoKey> } | undefined

/** The run-time secret of `env`, or the load error when it is unset or short. */
export function ogSecret(env: Record<string, string | undefined>): string {
  const secret = env[SECRET_NAME]
  if (!secret) throw new DiagnosticError(HAMUR_E6120, { name: SECRET_NAME })
  if (secret.length < MIN_LENGTH) throw new DiagnosticError(HAMUR_E6121, { name: SECRET_NAME, min: MIN_LENGTH })
  return secret
}

function keyOf(secret: string): Promise<CryptoKey> {
  if (keyed?.secret !== secret)
    keyed = {
      secret,
      key: crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
        "sign",
      ]),
    }
  return keyed.key
}

/** `<s>`: the lower-case hex of HMAC-SHA256 keyed by the secret. */
export async function signature(text: string, secret: string): Promise<string> {
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", await keyOf(secret), new TextEncoder().encode(text)))
  return Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Compares in constant time, so the answer's timing tells nothing of the right signature. */
export async function verifySignature(text: string, given: string, secret: string): Promise<boolean> {
  return timingSafeEqual(await signature(text, secret), given)
}
