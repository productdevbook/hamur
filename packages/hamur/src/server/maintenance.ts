import { createError, type HamurError } from "../app/error.ts"
import { HAMUR_E0224 } from "../shared/diagnostics/config/HAMUR_E0224.ts"
import { HAMUR_E0226 } from "../shared/diagnostics/config/HAMUR_E0226.ts"
import { fill } from "../shared/diagnostics/row.ts"
import { getCookie, setCookie } from "./cookie.ts"
import { sealFor, unsealFor } from "./crypto/seal.ts"
import { timingSafeEqual } from "./crypto/timing-safe-equal.ts"
import { useLogger, type HamurEvent } from "./event.ts"
import { isIPInRange } from "./ip-restriction.ts"
import { useStorage } from "./storage/index.ts"
import { defineTask } from "./task.ts"
import { isTaskPath } from "./task-endpoint.ts"
import { getRequestIP } from "./utils.ts"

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

/** The handler of an app with `server.maintenance` names the mount the state lives in. */
export function setMaintenanceStorage(name: string): void {
  storageName = name
  cached = undefined
}

const store = () => useStorage(storageName)

async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

async function load(): Promise<MaintenanceState | undefined> {
  try {
    const state = (await store().getItem<MaintenanceState>(MAINTENANCE_KEY)) ?? undefined
    cached = { at: Date.now(), state }
  } catch (error) {
    useLogger().child({ name: "hamur" }).error(error, "maintenance: reading the flag failed")
    cached = { at: Date.now(), state: cached?.state }
  }
  return cached.state
}

/** At most one read of the mount every 5 s per instance; requests in between compare against memory. */
function current(): Promise<MaintenanceState | undefined> | MaintenanceState | undefined {
  if (cached && Date.now() - cached.at < REFRESH_MS) return cached.state
  refreshing ??= load().finally(() => {
    refreshing = undefined
  })
  return refreshing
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

const downText = (problem: DownProblem): string =>
  "secret" in problem
    ? fill(HAMUR_E0224.code, HAMUR_E0224.message, {})
    : fill(HAMUR_E0226.code, HAMUR_E0226.message, problem)

export const down = defineTask<MaintenancePayload | undefined>({
  async run(payload) {
    const given = payload ?? {}
    const problem = downProblem(given)
    if (problem) throw new TypeError(downText(problem))
    const state: MaintenanceState = {
      since: new Date().toISOString(),
      ...(given.secret === undefined ? {} : { secretHash: await sha256Hex(given.secret) }),
      ...(given.retryAfter === undefined ? {} : { retryAfter: given.retryAfter }),
      ...(given.allow?.length ? { allow: given.allow } : {}),
      ...(given.message === undefined ? {} : { message: given.message }),
    }
    await store().setItem(MAINTENANCE_KEY, state)
    cached = { at: Date.now(), state }
    return { since: state.since }
  },
})

export const up = defineTask({
  async run() {
    await store().removeItem(MAINTENANCE_KEY)
    cached = { at: Date.now(), state: undefined }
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
    const headers = new Headers(event.response.headers)
    headers.set("location", baseURL)
    headers.set("cache-control", "no-store")
    return new Response(null, { status: 302, headers })
  }
  if (await bypassed(event, state)) return undefined
  const { headers } = event.response
  headers.set("cache-control", "no-store")
  if (state.retryAfter !== undefined) headers.set("retry-after", String(state.retryAfter))
  return createError({ status: 503, message: state.message ?? "Service Unavailable" })
}
