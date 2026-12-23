import { requestStore } from "../../server/context.ts"
import { eventInternals, inputOf, type HamurEvent } from "../../server/event.ts"
import { staticReadValues, watchRequest } from "../../server/static-guard.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import { HAMUR_E2108 } from "../../shared/diagnostics/server/HAMUR_E2108.ts"
import { addStaticRead, isPrerender } from "../../shared/prerender.ts"
import { notesOf } from "./notes.ts"
import type { ReadsContext } from "./reads.ts"

export interface StaticWindow {
  /** The runs the page waits for. */
  holding: number
  /** The pending reads the page does not wait for. */
  lazyReads: number
  files: Set<string>
  guard: (what: string, stack: string | undefined) => void
  /** The guard while only lazy reads are pending: it asks inside them alone. */
  lazyGuard: (what: string, stack: string | undefined) => void
  before: ((what: string, stack: string | undefined) => void) | undefined
  unwatch: () => void
}

/**
 * The static guard of an `ensureStatic` page's request: a read of the request throws on the prerender and warns once in dev.
 * The page chain and its slots read at once on one request, so it guards the event until the last of them ends; what a pending
 * lazy read reads counts only inside its context.
 */
function staticWindow(context: ReadsContext, event: HamurEvent): StaticWindow | undefined {
  const { dev, log, warnedStatic } = context
  const notes = notesOf(event)
  const state = eventInternals(event)
  if (state.routeRule?.ensureStatic !== true || !(isPrerender(inputOf(event)) || dev)) return undefined
  if (notes.staticWindow) return notes.staticWindow
  const building = isPrerender(inputOf(event))
  const files = new Set<string>()
  const guard = (what: string, stack: string | undefined) => {
    const values = staticReadValues([...files], what, stack)
    const message = fill(HAMUR_E2108.code, HAMUR_E2108.message, values)
    if (building) {
      addStaticRead(event.request, message)
      throw new DiagnosticError(HAMUR_E2108, values)
    }
    if (warnedStatic.has(message)) return
    warnedStatic.add(message)
    log.hamur.warn(diagnostic("HAMUR_W2021", message))
  }
  const window: StaticWindow = {
    holding: 0,
    lazyReads: 0,
    files,
    guard,
    lazyGuard: (what, stack) => (pendingRead(context, window) ? guard : window.before)?.(what, stack),
    before: state.staticGuard,
    unwatch: () => {},
  }
  window.unwatch = watchRequest(event.request, (what, stack) => {
    if (window.holding > 0 || pendingRead(context, window)) guard(what, stack)
  })
  notes.staticWindow = window
  return window
}

/** Inside a pending lazy read; without an async context nothing tells it from the render, so any read while one is pending. */
function pendingRead(context: ReadsContext, window: StaticWindow): boolean {
  return window.lazyReads > 0 && (!context.requestContext || requestStore()?.lazyRead === true)
}

function settleStatic(event: HamurEvent, window: StaticWindow): void {
  if (window.holding > 0) return
  const state = eventInternals(event)
  const lazy = window.lazyReads > 0
  if (state.staticGuard === window.guard || state.staticGuard === window.lazyGuard)
    state.staticGuard = lazy ? window.lazyGuard : window.before
  if (lazy) return
  notesOf(event).staticWindow = undefined
  window.unwatch()
}

export function guardStatic(context: ReadsContext, event: HamurEvent, files: () => string[]): () => void {
  const window = staticWindow(context, event)
  if (!window) return () => {}
  for (const file of files()) window.files.add(file)
  if (window.holding++ === 0) eventInternals(event).staticGuard = window.guard
  let closed = false
  return () => {
    if (closed) return
    closed = true
    window.holding--
    settleStatic(event, window)
  }
}

/** The guard of a lazy read, held until the read settles. */
export function guardLazyRead(context: ReadsContext, event: HamurEvent, file: () => string): () => void {
  const window = staticWindow(context, event)
  if (!window) return () => {}
  window.files.add(file())
  window.lazyReads++
  return () => {
    window.lazyReads--
    settleStatic(event, window)
  }
}
