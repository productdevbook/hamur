import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2483 } from "../shared/diagnostics/server/HAMUR_E2483.ts"
import { HAMUR_E2484 } from "../shared/diagnostics/server/HAMUR_E2484.ts"
import { HAMUR_E2485 } from "../shared/diagnostics/server/HAMUR_E2485.ts"
import { deleteCookie, setCookie } from "./cookie.ts"
import type { CookieOptions } from "../shared/cookie.ts"
import { peekAppKey } from "./crypto/app-key.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { callerOf } from "./telemetry/request-id.ts"
import { DRAFT_COOKIE, isDraftRequest, VERCEL_BYPASS_COOKIE, type DraftState } from "./draft.ts"

/** Seconds a draft cookie counts after `enable()` when it names no `maxAge`: one day. */
export const DRAFT_MAX_AGE = 86_400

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

function lifetime(options: DraftModeOptions | undefined): number {
  const maxAge = options?.maxAge ?? DRAFT_MAX_AGE
  if (!Number.isInteger(maxAge) || maxAge <= 0 || maxAge > 999_999_999)
    throw new DiagnosticError(HAMUR_E2483, { got: String(maxAge) })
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
      if (!peekAppKey()) throw new DiagnosticError(HAMUR_E2484, {})
      const state = stateOf(event)
      if (!state) throw new DiagnosticError(HAMUR_E2485, {})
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
