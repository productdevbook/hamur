import type { Payload } from "../../adapter/types.ts"
import type { AppContext } from "../../app/app.ts"
import type { RouteRule } from "../../config/types.ts"
import { ask } from "../../server/answer-mask.ts"
import type { ForwardedCookies } from "../../server/cookie.ts"
import { eventInternals, type HamurEvent } from "../../server/event.ts"
import type { StaticWindow } from "./static-window.ts"

export interface PageAsk {
  context?: Record<string, unknown>
  payload?: Payload
  error?: { value: unknown }
}

/** What the steps of a request leave for each other; a cache fork has its own. */
export interface RequestNotes {
  /** `renderPage` made the request: the context to merge and the payload the render built. */
  pageAsk?: PageAsk | undefined
  /** The headers are settled, so a cookie of an in-process call no longer reaches the answer. */
  sent?: boolean
  /** The answer depends on `Accept`. */
  negotiated?: boolean
  /** An `isr` page or `GET` route answer that runs through no page cache because only the CDN keeps it. */
  keptByCdnAlone?: boolean
  /** The answer keeps its own `cache-control: no-store`: a route rule must not let a CDN answer the next call. */
  ownCacheControl?: boolean
  /** A public file answers. */
  file?: boolean
  /** The path is a page under a `prerender: "shell"` rule: each answer but a file is `private, no-store`, whatever a rule set. */
  shell?: boolean
  /** The headers of the answer came from the network. */
  proxied?: boolean
  /** The rule of the path a rewrite went to. */
  targetRule?: RouteRule
  /** The app path, with its query, asked for (`useRoute().mask`) and the one a rewrite rendered for (`payload.rewrite`). */
  rewritten?: { from: string; to: string }
  app?: AppContext
  cookies?: ForwardedCookies
  staticWindow?: StaticWindow | undefined
  /** The error handlers run, so an error inside them does not enter them again. */
  inErrorHandlers?: boolean
  /** The headers of a JSON answer whose request set none, the security headers among them; absent where app code may read the answer before those are added. */
  prepared?: Headers | undefined
  /** The answer made with `prepared`, which the steps that read an answer's own headers have nothing to find in. */
  made?: Response
  /** A route JSON answer that copied the event's still private headers. */
  copied?: { response: Response; headers: Headers }
}

export const notesOf = (event: HamurEvent): RequestNotes => (eventInternals(event).notes ??= {})

export function noteNegotiated(event: HamurEvent): void {
  notesOf(event).negotiated = true
  ask(event, "negotiated vary")
}

export function noteKeptByCdnAlone(event: HamurEvent): void {
  notesOf(event).keptByCdnAlone = true
  ask(event, "cdn cache control")
}

export function noteFile(event: HamurEvent): void {
  notesOf(event).file = true
  ask(event, "file csp")
}

export function noteShell(event: HamurEvent): void {
  notesOf(event).shell = true
  ask(event, "shell")
}

export function noteProxied(event: HamurEvent): void {
  notesOf(event).proxied = true
  ask(event, "network mark")
}
