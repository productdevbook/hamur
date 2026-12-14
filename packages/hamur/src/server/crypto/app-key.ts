import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2242 } from "../../shared/diagnostics/server/HAMUR_E2242.ts"
import { HAMUR_E2243 } from "../../shared/diagnostics/server/HAMUR_E2243.ts"
import { HAMUR_E2244 } from "../../shared/diagnostics/server/HAMUR_E2244.ts"
import { HAMUR_W2008 } from "../../shared/diagnostics/server/HAMUR_W2008.ts"
import { toBase64Url } from "./base64url.ts"

const MAX_KEYS = 8
const KEY_BYTES = 32
export const APP_KEY_NOT_SET = HAMUR_E2244.message

/** The variable `hamur dev` hands its runner: one key for the whole `hamur dev`, used where `HAMUR_KEY` is unset. */
export const DEV_KEY_ENV = "HAMUR_DEV_KEY"

let keys: readonly string[] | undefined
let processKey: string | undefined
let warned = false
let pendingWarning: (() => void) | undefined

function decode(entry: string): Uint8Array | undefined {
  const text = entry.trim()
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) return undefined
  const plain = text.replace(/=+$/, "")
  if (plain.length % 4 === 1) return undefined
  const binary = atob(plain.replace(/-/g, "+").replace(/_/g, "/"))
  if (binary.length !== KEY_BYTES) return undefined
  const bytes = new Uint8Array(KEY_BYTES)
  for (let i = 0; i < KEY_BYTES; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** `HAMUR_KEY` as base64url texts, the first seals; one key of 32 bytes in base64 or base64url, or a comma-separated list of at most 8. */
export function parseAppKey(value: string): string[] {
  const entries = value.split(",")
  const parsed = entries.map(decode)
  if (parsed.some((bytes) => bytes === undefined)) throw new DiagnosticError(HAMUR_E2242, {})
  if (entries.length > MAX_KEYS) throw new DiagnosticError(HAMUR_E2243, { max: MAX_KEYS })
  return parsed.map((bytes) => toBase64Url(bytes!))
}

/** A new app key: base64url of 32 random bytes. */
export function createAppKey(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)))
}

/**
 * Called by the app handler at start with `HAMUR_KEY` from the preset's env. Unset under `hamur dev`, the key of this
 * `hamur dev` (`devKey`) or one made for the process, with one warning at its first use; unset in a build (the
 * prerender too), the first use throws.
 */
export function configureAppKey(
  value: string | undefined,
  options: { dev: boolean; devKey?: string; warn(message: string): void },
): void {
  pendingWarning = undefined
  if (value !== undefined) {
    keys = parseAppKey(value)
    return
  }
  if (!options.dev) {
    keys = undefined
    return
  }
  processKey ??= options.devKey === undefined ? createAppKey() : parseAppKey(options.devKey)[0]!
  keys = [processKey]
  if (!warned) pendingWarning = () => options.warn(diagnostic(HAMUR_W2008, {}))
}

/** The app key's entries as the secrets for the master key; throws when the server has none. */
export function useAppKey(): readonly string[] {
  if (!keys) throw new DiagnosticError(HAMUR_E2244, {})
  if (pendingWarning) {
    const warn = pendingWarning
    pendingWarning = undefined
    warned = true
    warn()
  }
  return keys
}

/** The app key's entries when the server has them, without the dev warning and without throwing when it has none. */
export function peekAppKey(): readonly string[] | undefined {
  return keys
}
