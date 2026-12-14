import type { HamurEvent } from "./event.ts"
import { useRuntimeConfig } from "./config.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2327 } from "../shared/diagnostics/server/HAMUR_E2327.ts"
import { HAMUR_E2328 } from "../shared/diagnostics/server/HAMUR_E2328.ts"
import { HAMUR_E2329 } from "../shared/diagnostics/server/HAMUR_E2329.ts"
import { readSecret, type Secret } from "./storage/secrets.ts"
import { getRequestIP } from "./utils.ts"

export interface TurnstileOptions {
  /** The widget's secret key; default `runtimeConfig.turnstileSecretKey`. */
  secret?: Secret
  /** The action the widget was rendered with; another one fails with `action-mismatch`. */
  action?: string
  /** The hostname the token must come from; another one fails with `hostname-mismatch`. */
  hostname?: string
  /** The siteverify endpoint, for a proxy and for tests. */
  siteverifyURL?: string
  /** Sent as `idempotency_key`; default a random UUID. Pass the same one to retry a call safely. */
  idempotencyKey?: string
}

export interface TurnstileResult {
  success: boolean
  errorCodes: string[]
  hostname?: string
  action?: string
  challengeTs?: string
}

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const MAX_TOKEN = 2048
const TIMEOUT_MS = 10_000

const internalError = (): TurnstileResult => ({ success: false, errorCodes: ["internal-error"] })

const DEFAULT_KEY = "turnstileSecretKey"

function readTurnstileSecret(secret: Secret | undefined, event: HamurEvent): string {
  if (secret === undefined) {
    const read = useRuntimeConfig(event)[DEFAULT_KEY]
    if (read === undefined || read === null || read === "") throw new DiagnosticError(HAMUR_E2327, { key: DEFAULT_KEY })
    if (typeof read !== "string") throw new DiagnosticError(HAMUR_E2328, { key: DEFAULT_KEY, type: typeof read })
    return read
  }
  const read = readSecret(secret, "verifyTurnstile secret")
  if (read === "") throw new DiagnosticError(HAMUR_E2329, {})
  return read
}

const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined)

/** Checks a Cloudflare Turnstile token with siteverify. A network error, a non-2xx or bad answer, or an empty or over-long token is `internal-error`. */
export async function verifyTurnstile(
  event: HamurEvent,
  token: string,
  options: TurnstileOptions = {},
): Promise<TurnstileResult> {
  if (typeof token !== "string" || token === "" || token.length > MAX_TOKEN) return internalError()
  const secret = readTurnstileSecret(options.secret, event)
  let body: Record<string, unknown>
  try {
    const remoteip = getRequestIP(event)
    const response = await fetch(options.siteverifyURL ?? SITEVERIFY, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        secret,
        response: token,
        ...(remoteip ? { remoteip } : {}),
        idempotency_key: options.idempotencyKey ?? crypto.randomUUID(),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`siteverify answered ${response.status}`)
    const parsed: unknown = await response.json()
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      throw new TypeError("siteverify answered JSON that is not an object")
    body = parsed as Record<string, unknown>
  } catch (error) {
    event.log.child({ name: "hamur" }).warn(error, "verifyTurnstile: the siteverify call failed")
    return internalError()
  }
  const codes = body["error-codes"]
  const success = body.success === true
  const listed = Array.isArray(codes) ? codes.filter((code): code is string => typeof code === "string") : []
  const errorCodes = !success && listed.length === 0 ? ["internal-error"] : listed
  const hostname = text(body.hostname)
  const action = text(body.action)
  const challengeTs = text(body.challenge_ts)
  const result: TurnstileResult = {
    success,
    errorCodes,
    ...(hostname !== undefined && { hostname }),
    ...(action !== undefined && { action }),
    ...(challengeTs !== undefined && { challengeTs }),
  }
  if (!result.success) return result
  if (options.action !== undefined && action !== options.action)
    return { ...result, success: false, errorCodes: [...errorCodes, "action-mismatch"] }
  if (options.hostname !== undefined && hostname?.toLowerCase() !== options.hostname.toLowerCase()) {
    return { ...result, success: false, errorCodes: [...errorCodes, "hostname-mismatch"] }
  }
  return result
}
