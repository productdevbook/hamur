import { requestStore } from "./context.ts"
import { deleteCookie, getSignedCookie, setCookie } from "./cookie.ts"
import type { CookieOptions } from "../shared/cookie.ts"
import { peekAppKey } from "./crypto/app-key.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { callerOf } from "./telemetry/request-id.ts"

/** The cookie that makes a request a draft request; its value is the build id signed with the app key. */
export const DRAFT_COOKIE = "__hamur_draft"
/** The cookie that makes Vercel's ISR cache pass a request to the function. */
export const VERCEL_BYPASS_COOKIE = "__prerender_bypass"
export const DRAFT_KEY_MISSING = "useDraftMode needs HAMUR_KEY; run hamur create-key"
/** Seconds a draft cookie counts after `enable()` when it names no `maxAge`: one day. */
export const DRAFT_MAX_AGE = 86_400
/** Seconds an issue time may lie ahead of this clock (another instance's clock). */
const CLOCK_SKEW = 60

/** What the app handler records on a request it serves: the build, whether it runs under `hamur dev`, `app.baseURL`, and whether the request carried a valid draft cookie. */
export interface DraftState {
  buildId: string
  dev: boolean
  path: string
  enabled: boolean
}

export interface DraftModeOptions {
  /** Seconds the cookie counts, default one day; the cookie's `Max-Age` and the signed lifetime. */
  maxAge?: number
}

export interface DraftMode {
  readonly enabled: boolean
  enable(options?: DraftModeOptions): void
  disable(): void
}

let bypassToken: (() => string) | undefined

/** Called by the vercel preset with its ISR `bypassToken`, so `enable()` also sets `__prerender_bypass`. */
export function setDraftBypass(token: (() => string) | undefined): void {
  bypassToken = token
}

/** The draft state of the event, else of the request it was called from in process (a cache fork, an in-process `$fetch`). */
function stateOf(event: HamurEvent | undefined): DraftState | undefined {
  for (let at = event; at; at = callerOf(at.request)) {
    const state = eventInternals(at).draft
    if (state) return state
  }
  return undefined
}

/** True while `event` (or the current request) is a draft request, or was called in process from one; every cache skips it. */
export function isDraftRequest(event?: HamurEvent): boolean {
  for (let at = event ?? requestStore()?.event; at; at = callerOf(at.request))
    if (eventInternals(at).draft?.enabled) return true
  return false
}

/** Called by the app handler for each request it serves: a draft cookie counts only when its signature verifies under the app key for this build. */
export async function readDraftMode(event: HamurEvent, build: Omit<DraftState, "enabled">): Promise<DraftState> {
  const state: DraftState = { ...build, enabled: false }
  eventInternals(event).draft = state
  if (peekAppKey()) state.enabled = current(await getSignedCookie(event, DRAFT_COOKIE), build.buildId)
  return state
}

/** A signed `<build id>.<issued at, s>.<max age, s>` of this build, issued at most `CLOCK_SKEW` ahead and not older than its max age. */
function current(value: string | undefined, buildId: string): boolean {
  const parts = value?.split(".")
  if (parts?.length !== 3 || parts[0] !== buildId || !/^\d{1,12}$/.test(parts[1]!) || !/^\d{1,9}$/.test(parts[2]!))
    return false
  const now = Math.floor(Date.now() / 1000)
  const issued = Number(parts[1])
  return issued <= now + CLOCK_SKEW && now - issued < Number(parts[2])
}

function lifetime(options: DraftModeOptions | undefined): number {
  const maxAge = options?.maxAge ?? DRAFT_MAX_AGE
  if (!Number.isInteger(maxAge) || maxAge <= 0 || maxAge > 999_999_999)
    throw new TypeError(`useDraftMode maxAge must be a positive whole number of seconds (got ${String(maxAge)})`)
  return maxAge
}

function attributes(state: DraftState): CookieOptions {
  return { path: state.path, httpOnly: true, ...(state.dev ? { sameSite: "lax" } : { secure: true, sameSite: "none" }) }
}

/** Whether the request is a draft request, and `enable()`/`disable()` to set or delete the signed draft cookie for the next requests. */
export function useDraftMode(event: HamurEvent): DraftMode {
  return {
    get enabled() {
      return isDraftRequest(event)
    },
    enable(given) {
      const maxAge = lifetime(given)
      if (!peekAppKey()) throw new Error(DRAFT_KEY_MISSING)
      const state = stateOf(event)
      if (!state) throw new Error("useDraftMode needs the event of a request the app handler serves")
      const options = { ...attributes(state), maxAge }
      setCookie(event, DRAFT_COOKIE, `${state.buildId}.${Math.floor(Date.now() / 1000)}.${maxAge}`, {
        ...options,
        signed: true,
      })
      if (bypassToken) setCookie(event, VERCEL_BYPASS_COOKIE, bypassToken(), options)
    },
    disable() {
      const state = stateOf(event)
      const options = state ? attributes(state) : { path: "/", httpOnly: true }
      deleteCookie(event, DRAFT_COOKIE, options)
      if (bypassToken) deleteCookie(event, VERCEL_BYPASS_COOKIE, options)
    },
  }
}
