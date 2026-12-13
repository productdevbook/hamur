import { createError } from "../app/error.ts"
import type { ServerStep } from "../app/server-function.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { getRequestFingerprint } from "./fingerprint.ts"
import { useStorage } from "./storage/index.ts"
import { sha256Hex } from "./storage/sigv4.ts"
import { getRequestIP } from "./utils.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2528 } from "../shared/diagnostics/server/HAMUR_E2528.ts"
import { HAMUR_E2529 } from "../shared/diagnostics/server/HAMUR_E2529.ts"
import { HAMUR_E2530 } from "../shared/diagnostics/server/HAMUR_E2530.ts"
import { HAMUR_E2531 } from "../shared/diagnostics/server/HAMUR_E2531.ts"
import { HAMUR_E2532 } from "../shared/diagnostics/server/HAMUR_E2532.ts"
import { HAMUR_W2026 } from "../shared/diagnostics/server/HAMUR_W2026.ts"

export type RateLimitKey =
  "ip" | "fingerprint" | ((args: { event: HamurEvent; input: unknown }) => string | Promise<string>)

export interface RateLimitOptions {
  /** Requests a key may make in one window, an integer from 1 to 1000000. */
  limit: number
  /** Seconds of the fixed window, an integer from 1 to 86400. */
  window: number
  /** `"ip"` (default) counts per client address (`getRequestIP`), `"fingerprint"` per `getRequestFingerprint(event)`; a function gives the key text. */
  key?: RateLimitKey
  /** The storage mount that counts; default `ratelimit`. */
  storage?: string
}

const MAX_LIMIT = 1_000_000
const MAX_WINDOW = 86_400

const inRange = (value: unknown, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max

/** The range problems of `limit` and `window` as `[field, problem]`, shared by the step and the route rule. */
export function rateLimitProblems(options: { limit?: unknown; window?: unknown }): Array<[string, string]> {
  return [
    ...(inRange(options.limit, MAX_LIMIT)
      ? []
      : [["limit", `must be an integer from 1 to ${MAX_LIMIT}`] as [string, string]]),
    ...(inRange(options.window, MAX_WINDOW)
      ? []
      : [["window", `must be an integer of seconds from 1 to ${MAX_WINDOW}`] as [string, string]]),
  ]
}

let warnedUnknown = false

function ipKey(event: HamurEvent): string {
  const address = getRequestIP(event)
  if (address !== undefined) return `ip:${address}`
  if (!warnedUnknown) {
    warnedUnknown = true
    event.log.child({ name: "hamur" }).warn(diagnostic(HAMUR_W2026, {}))
  }
  return "ip:unknown"
}

async function namedKey(event: HamurEvent, key: "ip" | "fingerprint"): Promise<string> {
  return key === "ip" ? ipKey(event) : `fp:${await getRequestFingerprint(event)}`
}

/**
 * Counts the request in the fixed window of `window` seconds that holds now, under the hash of `scope` and `key`, and
 * sets the `RateLimit-*` headers; above `limit` throws 429 with `Retry-After`.
 */
async function count(
  event: HamurEvent,
  options: { limit: number; window: number; storage?: string },
  scope: string,
  key: string,
): Promise<void> {
  const { limit, window, storage = "ratelimit" } = options
  const now = Date.now() / 1000
  const start = Math.floor(now / window) * window
  const hash = (await sha256Hex(`${scope}\n${key}`)).slice(0, 32)
  const used = await useStorage(storage).increment(`${hash}:${start}`, 1, { ttl: window })
  const reset = Math.max(1, Math.ceil(start + window - now))
  const headers = event.response.headers
  headers.set("ratelimit-limit", String(limit))
  headers.set("ratelimit-remaining", String(Math.max(0, limit - used)))
  headers.set("ratelimit-reset", String(reset))
  if (used <= limit) return
  headers.set("retry-after", String(reset))
  throw createError({ status: 429, message: "Too Many Requests" })
}

/** A request step that counts each request in a fixed window and answers 429 above `limit`. */
export function rateLimit(options: RateLimitOptions): ServerStep {
  if (typeof options !== "object" || options === null) throw new DiagnosticError(HAMUR_E2528, {})
  for (const [field, problem] of rateLimitProblems(options)) throw new DiagnosticError(HAMUR_E2529, { field, problem })
  const { key = "ip", storage } = options
  if (key !== "ip" && key !== "fingerprint" && typeof key !== "function") throw new DiagnosticError(HAMUR_E2530, {})
  if (storage !== undefined && (typeof storage !== "string" || storage === ""))
    throw new DiagnosticError(HAMUR_E2531, {})
  const scope = `step ${options.limit}/${options.window}`
  return async ({ event, input }) => {
    let text: string
    if (key === "ip" || key === "fingerprint") text = await namedKey(event, key)
    else {
      const given: unknown = await key({ event, input })
      if (typeof given !== "string")
        throw new DiagnosticError(HAMUR_E2532, { got: given === null ? "null" : typeof given })
      text = `fn:${given}`
    }
    const call = eventInternals(event).actionCall?.()
    await count(event, options, call ? `${scope} fn ${call.name}` : scope, text)
  }
}

/** The `rateLimit` route rule; `pattern` is the rule that set it, so each rule counts apart. `"fingerprint"` keys on the default fingerprint. */
export async function limitByRule(
  event: HamurEvent,
  rule: { limit: number; window: number; key?: "ip" | "fingerprint" },
  pattern: string,
): Promise<void> {
  await count(event, rule, `rule ${pattern}`, await namedKey(event, rule.key ?? "ip"))
}
