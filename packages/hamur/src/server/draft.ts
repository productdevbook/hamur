import { ask } from "./answer-mask.ts"
import { requestStore } from "./context.ts"
import { getSignedCookie } from "./cookie.ts"
import { peekAppKey } from "./crypto/app-key.ts"
import { inputOf, eventInternals, type HamurEvent } from "./event.ts"
import { callerOf } from "./telemetry/request-id.ts"

/** The cookie that makes a request a draft request; its value, signed with the app key, names the build and, in an app with tenants, the tenant that turned it on. */
export const DRAFT_COOKIE = "__hamur_draft"
/** The cookie that makes Vercel's ISR cache pass a request to the function. */
export const VERCEL_BYPASS_COOKIE = "__prerender_bypass"
/** Seconds an issue time may lie ahead of this clock (another instance's clock). */
const CLOCK_SKEW = 60

/** What the app handler records on a request it serves: the build, whether it runs under `hamur dev`, `app.baseURL`, and the request's tenant, and whether the request carried a valid draft cookie. */
export interface DraftState {
  buildId: string
  dev: boolean
  path: string
  /** The id of the tenant; none for the base site and in an app without tenants. */
  tenant?: string | undefined
  enabled: boolean
}

/** The part of the draft state every request of a handler shares. */
export type DraftBuild = Pick<DraftState, "buildId" | "dev" | "path">

/** True while `event` (or the current request) is a draft request, or was called in process from one; every cache skips it. */
export function isDraftRequest(event?: HamurEvent): boolean {
  for (let at = event ?? requestStore()?.event; at; at = callerOf(inputOf(at)))
    if (eventInternals(at).draft?.enabled) return true
  return false
}

/** True while `event` (or the current request), or a request that called it in process, is a draft request or called `bypassCache`: every cache skips it. */
export function skipsCaches(event?: HamurEvent): boolean {
  for (let at = event ?? requestStore()?.event; at; at = callerOf(inputOf(at))) {
    const { answer, draft } = eventInternals(at)
    if (answer.bypassed || draft?.enabled) return true
  }
  return false
}

/** Called by the app handler for each request it serves: a draft cookie counts only when its signature verifies under the app key for this build and the request's tenant, which is resolved before. */
export async function readDraftMode(event: HamurEvent, build: DraftBuild): Promise<DraftState> {
  const state: DraftState = { ...build, tenant: eventInternals(event).tenant?.tenant, enabled: false }
  eventInternals(event).draft = state
  if (peekAppKey()) state.enabled = current(await getSignedCookie(event, DRAFT_COOKIE), state)
  if (state.enabled) ask(event, "cdn tags")
  return state
}

/** What `enable()` signs: `<build id>.<issued at, s>.<max age, s>`, and `.<tenant>` after it for a request of a tenant. */
export function draftValue({ buildId, tenant }: DraftState, issued: number, maxAge: number): string {
  return [buildId, issued, maxAge, ...(tenant === undefined ? [] : [tenant])].join(".")
}

/** A `draftValue` of this build and tenant, issued at most `CLOCK_SKEW` ahead and not older than its max age. */
function current(value: string | undefined, state: DraftState): boolean {
  const [, issuedAt = "", maxAge = ""] = value?.split(".") ?? []
  if (!/^\d{1,12}$/.test(issuedAt) || !/^\d{1,9}$/.test(maxAge)) return false
  const issued = Number(issuedAt)
  if (value !== draftValue(state, issued, Number(maxAge))) return false
  const now = Math.floor(Date.now() / 1000)
  return issued <= now + CLOCK_SKEW && now - issued < Number(maxAge)
}
