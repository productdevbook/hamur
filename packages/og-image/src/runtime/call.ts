import type { AppContext, SeoMetaInput } from "hamur/app"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6111 } from "../diagnostics/HAMUR_E6111.ts"

/** The payload state the server render leaves for the client's tags. */
export const OG_STATE = "hamur:og-image"

export interface OgImageState {
  /** The route path of the render that wrote it; another page shows none of its tags. */
  path: string
  seo: SeoMetaInput
}

/** The server side of one request's app: it checks a call and keeps the last one for `page:finish`. */
export interface OgServerSide {
  record(input: Record<string, unknown>): void
}

const sides = new WeakMap<AppContext, OgServerSide>()

export function bindServerSide(app: AppContext, side: OgServerSide): void {
  sides.set(app, side)
}

export function appOfCall(useApp: () => AppContext): AppContext {
  try {
    return useApp()
  } catch (error) {
    // Qwik's useApp throws the promise of the client's start, which the render waits for
    if (error instanceof Promise) throw error
    throw new DiagnosticError(HAMUR_E6111, {})
  }
}

/** On the server, checks the call (its errors are thrown here) and keeps it for the plugin, which writes the tags once the page finished; false on the client. */
export function recordCall(app: AppContext, input: unknown): boolean {
  if (!app.event) return false
  sides.get(app)?.record((input ?? {}) as Record<string, unknown>)
  return true
}

/** On the client, the tags the server render left in the state, while the page on screen is the one it rendered. */
export function stateSeo(app: AppContext, path: string): SeoMetaInput {
  const state = app.state.get<OgImageState>(OG_STATE)
  return state?.path === path ? state.seo : {}
}
