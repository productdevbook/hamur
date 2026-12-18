import { requestStore } from "./context.ts"
import { getSignedCookie } from "./cookie.ts"
import { peekAppKey } from "./crypto/app-key.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { callerOf } from "./telemetry/request-id.ts"

/** The cookie that makes a request a draft request; its value is the build id signed with the app key. */
export const DRAFT_COOKIE = "__hamur_draft"
/** The cookie that makes Vercel's ISR cache pass a request to the function. */
export const VERCEL_BYPASS_COOKIE = "__prerender_bypass"
/** Seconds an issue time may lie ahead of this clock (another instance's clock). */
const CLOCK_SKEW = 60

/** What the app handler records on a request it serves: the build, whether it runs under `hamur dev`, `app.baseURL`, and whether the request carried a valid draft cookie. */
export interface DraftState {
  buildId: string
  dev: boolean
  path: string
  enabled: boolean
}

/** True while `event` (or the current request) is a draft request, or was called in process from one; every cache skips it. */
export function isDraftRequest(event?: HamurEvent): boolean {
  for (let at = event ?? requestStore()?.event; at; at = callerOf(at.request))
    if (eventInternals(at).draft?.enabled) return true
  return false
}

/** True while `event` (or the current request), or a request that called it in process, is a draft request or called `bypassCache`: every cache skips it. */
export function skipsCaches(event?: HamurEvent): boolean {
  for (let at = event ?? requestStore()?.event; at; at = callerOf(at.request)) {
    const state = eventInternals(at)
    if (state.cacheBypassed || state.draft?.enabled) return true
  }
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
