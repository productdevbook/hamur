import { createError, type HamurError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E0224, HAMUR_E0226 } from "../shared/diagnostics/texts/config.ts"
import { getCookie, setCookie } from "./cookie.ts"
import { sealFor, unsealFor } from "./crypto/seal.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { useLogger, type HamurEvent } from "./event.ts"
import { isIPInRange } from "../shared/ip-ranges.ts"
import { useStorage } from "./storage/index.ts"
import { defineTask } from "./task.ts"
import { isTaskPath } from "./task-endpoint.ts"
import { getRequestIP } from "./utils.ts"
import { locationHeaders } from "../shared/url.ts"

/** The key of the mount that holds the state. */
export const MAINTENANCE_KEY = "hamur:maintenance"
export const BYPASS_COOKIE = "__Host-hamur-bypass"
const PURPOSE = "hamur-maintenance"
const REFRESH_MS = 5000
const BYPASS_SECONDS = 12 * 60 * 60
const SECRET = /^[A-Za-z0-9_-]{16,128}$/

/** What `hamur:down` writes. */
export interface MaintenanceState {
  since: string
  /** The SHA-256 hex of the secret. */
  secretHash?: string
  retryAfter?: number
  allow?: string[]
  message?: string
}

/** The payload of `hamur:down`. */
export interface MaintenancePayload {
  secret?: string
  retryAfter?: number
  allow?: string[]
  message?: string
}

let storageName = "data"
let cached: { at: number; state: MaintenanceState | undefined } | undefined
let refreshing: Promise<MaintenanceState | undefined> | undefined
let changes = 0

/** A read that began before this holds the old state, so it is not kept. */
function changed(next: typeof cached): void {
  changes++
  cached = next
  refreshing = undefined
}

/** The handler of an app with `server.maintenance` names the mount the state lives in. */
export function setMaintenanceStorage(name: string): void {
  storageName = name
  changed(undefined)
}

const store = () => useStorage(storageName)

async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

async function load(): Promise<MaintenanceState | undefined> {
  const before = changes
  let state: MaintenanceState | undefined
  try {
    state = (await store().getItem<MaintenanceState>(MAINTENANCE_KEY)) ?? undefined
  } catch (error) {
    useLogger().child({ name: "hamur" }).error(error, "maintenance: reading the flag failed")
    state = cached?.state
  }
  if (changes !== before) return current()
  cached = { at: Date.now(), state }
  return state
}

/** At most one read of the mount every 5 s per instance; requests in between compare against memory. */
function current(): Promise<MaintenanceState | undefined> | MaintenanceState | undefined {
  if (cached && Date.now() - cached.at < REFRESH_MS) return cached.state
  if (refreshing) return refreshing
  const read: Promise<MaintenanceState | undefined> = load().finally(() => {
    if (refreshing === read) refreshing = undefined
  })
  refreshing = read
  return read
}

/** The first problem of a `hamur:down` payload: a bad secret, or the option and what it must be. */
export type DownProblem = { secret: true } | { option: string; expected: string; got: string }

export function downProblem(payload: MaintenancePayload): DownProblem | undefined {
  const { secret, retryAfter, allow, message } = payload
  if (secret !== undefined && !(typeof secret === "string" && SECRET.test(secret))) return { secret: true }
  if (retryAfter !== undefined && !(Number.isSafeInteger(retryAfter) && retryAfter > 0))
    return { option: "--retry-after", expected: "a positive whole number of seconds", got: "" }
  for (const range of allow === undefined ? [] : Array.isArray(allow) ? allow : [allow]) {
    try {
      isIPInRange("0.0.0.0", range)
    } catch {
      return {
        option: "--allow",
        expected: "an IP address or a CIDR range",
        got: ` (got ${JSON.stringify(range)})`,
      }
    }
  }
  if (allow !== undefined && !Array.isArray(allow))
    return { option: "--allow", expected: "a list of addresses", got: "" }
  if (message !== undefined && typeof message !== "string") return { option: "--message", expected: "text", got: "" }
  return undefined
}

const downError = (problem: DownProblem): DiagnosticError =>
  "secret" in problem ? new DiagnosticError(HAMUR_E0224, {}) : new DiagnosticError(HAMUR_E0226, problem)

export const down = defineTask<MaintenancePayload | undefined>({
  async run(payload) {
    const given = payload ?? {}
    const problem = downProblem(given)
    if (problem) throw downError(problem)
    const state: MaintenanceState = {
      since: new Date().toISOString(),
      ...(given.secret === undefined ? {} : { secretHash: await sha256Hex(given.secret) }),
      ...(given.retryAfter === undefined ? {} : { retryAfter: given.retryAfter }),
      ...(given.allow?.length ? { allow: given.allow } : {}),
      ...(given.message === undefined ? {} : { message: given.message }),
    }
    await store().setItem(MAINTENANCE_KEY, state)
    changed({ at: Date.now(), state })
    return { since: state.since }
  },
})

export const up = defineTask({
  async run() {
    await store().removeItem(MAINTENANCE_KEY)
    changed({ at: Date.now(), state: undefined })
    return null
  },
})

async function bypassed(event: HamurEvent, state: MaintenanceState): Promise<boolean> {
  const ip = getRequestIP(event)
  if (ip !== undefined && state.allow?.some((range) => isIPInRange(ip, range))) return true
  const cookie = getCookie(event, BYPASS_COOKIE)
  if (cookie === undefined) return false
  const opened = await unsealFor<{ since: string }>(cookie, { purpose: PURPOSE })
  return opened?.since === state.since
}

/** The path below `baseURL` as one secret segment, else `undefined`. */
function secretOf(below: string | undefined): string | undefined {
  if (below === undefined || below.length < 2 || below.indexOf("/", 1) !== -1) return undefined
  try {
    return decodeURIComponent(below.slice(1))
  } catch {
    return undefined
  }
}

/**
 * The answer of a request while the app is down: `undefined` lets it pass, a `Response` is the bypass redirect, and the
 * returned error is the 503 the handler throws. The task endpoint is never refused.
 */
export async function maintenanceAnswer(
  event: HamurEvent,
  below: string | undefined,
  baseURL: string,
): Promise<Response | HamurError | undefined> {
  if (isTaskPath(below)) return undefined
  const state = await current()
  if (!state) return undefined
  const secret = event.request.method === "GET" ? secretOf(below) : undefined
  if (
    secret !== undefined &&
    state.secretHash !== undefined &&
    timingSafeEqual(await sha256Hex(secret), state.secretHash)
  ) {
    setCookie(event, BYPASS_COOKIE, await sealFor({ since: state.since }, { purpose: PURPOSE, ttl: BYPASS_SECONDS }), {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      maxAge: BYPASS_SECONDS,
    })
    const headers = locationHeaders(baseURL, event.response.headers)
    headers.set("cache-control", "no-store")
    return new Response(null, { status: 302, headers })
  }
  if (await bypassed(event, state)) return undefined
  const { headers } = event.response
  headers.set("cache-control", "no-store")
  if (state.retryAfter !== undefined) headers.set("retry-after", String(state.retryAfter))
  return createError({ status: 503, message: state.message ?? "Service Unavailable" })
}
