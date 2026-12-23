import type { LazyRoute } from "../../app/routes.ts"
import type { ReadContext } from "../../app/read.ts"
import type { Logger } from "../../log/logger.ts"
import type { RequestStore } from "../../server/context.ts"
import type { createFetch } from "../../server/fetch.ts"
import type { AsyncContext } from "../../server/telemetry/trace.ts"
import type { ServerFunctionContext } from "./server-function.ts"
import {
  runLoaders,
  type BaseLoaderContext,
  type DetachedLoad,
  type LoaderRoute,
  type RunLoadersOptions,
} from "../../app/loader.ts"
import { fetchDependency } from "../../app/fetch-dependency.ts"
import { calledNoStore } from "../../server/cache.ts"
import { requestStore, withEvent } from "../../server/context.ts"
import {
  inputOf,
  eventInternals,
  requestEvent,
  runtimeInfo,
  writtenHeaders,
  type HamurEvent,
} from "../../server/event.ts"
import { requestMemo } from "../../server/memo.ts"
import { staticReadValues, watchRequest } from "../../server/static-guard.ts"
import { addServerTiming } from "../../server/telemetry/server-timing.ts"
import { diagnostic, DiagnosticError } from "../../shared/diagnostic-link.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import { HAMUR_E2108 } from "../../shared/diagnostics/server/HAMUR_E2108.ts"
import { HAMUR_W2020 } from "../../shared/diagnostics/server/HAMUR_W2020.ts"
import { keepsImports, memoImport } from "../../shared/memo-import.ts"
import { addStaticRead, isPrerender, type EntriesAsk } from "../../shared/prerender.ts"
import { slashPath } from "../../shared/slash-path.ts"
import { stringify } from "../../shared/serialize.ts"
import { setFunctionFailure, thrownBehind } from "../function.ts"
import { notesOf } from "./notes.ts"
import type { ReadRun } from "./reads.ts"
import type { tracedRead } from "./tracing.ts"
import { failInProcess } from "./server-function.ts"

/**
 * What running a page's loads reads: the route records, the layouts' loader routes, the request context and the
 * server function context of a detached load's failures. It keeps the copies of the routes whose loaders stay
 * imported and the static reads already warned of.
 */
export interface LoadersContext {
  dev: boolean
  routes: LazyRoute[]
  layoutRoutes: Map<string, LoaderRoute>
  readonly requestContext: AsyncContext<RequestStore> | undefined
  readonly serverTiming: boolean
  log: { hamur: Pick<Logger, "warn"> }
  serverFunctionContext: ServerFunctionContext
  keptLoaderRoutes: WeakMap<LazyRoute, LazyRoute>
  warnedStatic: Set<string>
  requestFetch: (event: HamurEvent) => ReturnType<typeof createFetch>
  /** Dev only: told of each read that ended. */
  devReads: ((run: ReadRun) => void) | undefined
  /** What a function of `app/` a page reads gets beside its input. */
  readContext: (event: HamurEvent) => ReadContext
  tracedRead: typeof tracedRead
}

/** The chain's loaders, as one `loader` entry with the names of the routes whose loader ran. */
/** The layout's loader runs first in the chain, so `parent()` of a page loader with no loader above it gets the layout's data. */
export function loaderChain(context: LoadersContext, chain: LazyRoute[], layout: string | undefined): LoaderRoute[] {
  const route = layout === undefined ? undefined : context.layoutRoutes.get(layout)
  const kept = keepsImports() ? chain.map((entry) => keptLoaders(context, entry)) : chain
  return route ? [route, ...kept] : kept
}

/** The build's records are shared with the prerender and the dev server, so a kept loader goes on a copy of its route. */
function keptLoaders(context: LoadersContext, route: LazyRoute): LazyRoute {
  const { keptLoaderRoutes } = context
  if (!route.loader) return route
  let kept = keptLoaderRoutes.get(route)
  if (!kept) {
    kept = {
      ...route,
      loader: memoImport(route.loader),
      ...(route.sharedLoader ? { sharedLoader: memoImport(route.sharedLoader) } : {}),
    }
    keptLoaderRoutes.set(route, kept)
  }
  return kept
}

/** The build asks a page's handler or its `x.load.ts` for its `entries`; the answer is `{ entries }` or `{ threw }` in the payload format. */
export async function entriesAnswer(context: LoadersContext, ask: EntriesAsk): Promise<Response> {
  const { routes } = context
  const find = (list: LazyRoute[]): LazyRoute | undefined => {
    for (const route of list) {
      const found = route.name === ask.route ? route : find(route.children)
      if (found) return found
    }
    return undefined
  }
  const headers = { "content-type": "application/json" }
  try {
    const route = find(routes)
    if (route?.entriesHandler) {
      const list = await route.entriesHandler()
      const entries = await (ask.parent ? list({ parent: ask.parent }) : list())
      return new Response(stringify({ entries }, "payload"), { headers })
    }
    const mod = await route?.loader?.()
    if (typeof mod?.entries !== "function")
      return new Response(stringify({ threw: `route ${ask.route} has no entries` }, "payload"), {
        status: 500,
        headers,
      })
    return new Response(stringify({ entries: await mod.entries({ parent: ask.parent }) }, "payload"), { headers })
  } catch (thrown) {
    // The build prints the message; the overlay of `hamur dev` would show it in the browser.
    const error = context.dev ? thrown : thrownBehind(thrown)
    return new Response(stringify({ threw: error instanceof Error ? error.message : String(error) }, "payload"), {
      status: 500,
      headers,
    })
  }
}

/** The load file of `route` from `app/` on, its name when the record has none. */
export function loadFileOf(route: LoaderRoute): string {
  const file = (route as LazyRoute).loaderFile
  if (!file) return route.name
  const path = slashPath(file)
  return path.slice(path.lastIndexOf("/app/") + 1)
}

/**
 * A `blocking = false` load runs on a view of the request's event with a response of its own, so a status or a
 * header it or a handler it calls writes never reaches the answer; such a write, or its redirect, logs the dev line.
 */
const detachedLoad =
  (context: LoadersContext, event: HamurEvent) =>
  (route: LoaderRoute): DetachedLoad => {
    const { dev, log, serverFunctionContext, requestFetch } = context
    requestMemo(event)
    const internals = eventInternals(event)
    const view = requestEvent(inputOf(event), internals.settings, { params: event.params, runtime: runtimeInfo(event) })
    view.url = event.url
    view.context = event.context
    view.waitUntil = event.waitUntil
    Object.assign(eventInternals(view), internals, { notes: undefined })
    setFunctionFailure(view, failInProcess(serverFunctionContext, event))
    return {
      context: {
        event: view,
        fetch: requestFetch(view),
        setHeaders(values) {
          for (const [name, value] of Object.entries(values)) view.response.headers.set(name, value)
        },
      },
      run: (start) => withEvent(view, start),
      end(redirected) {
        // what keeps the answer out of the caches is marked on the answer itself, so its header is no lost one
        const headers = [...(writtenHeaders(view)?.keys() ?? [])].filter(
          (name) => name !== "cache-control" || !calledNoStore(view),
        )
        const { status, statusText } = view.response
        const wrote = status !== 200 || statusText !== undefined || headers.length > 0
        if (dev && (redirected || wrote)) log.hamur.warn(diagnostic(HAMUR_W2020, { file: loadFileOf(route) }))
      },
    }
  }

export interface StaticWindow {
  loads: number
  /** The pending reads the page does not wait for. */
  lazyReads: number
  views: Set<HamurEvent>
  files: Set<string>
  guard: (what: string, stack: string | undefined) => void
  /** The guard while only lazy reads are pending: it asks inside them alone. */
  lazyGuard: (what: string, stack: string | undefined) => void
  before: ((what: string, stack: string | undefined) => void) | undefined
  unwatch: () => void
}

/**
 * The static guard of an `ensureStatic` page's request: a read of the request throws on the prerender and warns once in dev.
 * The page chain and its slots load at once on one request, so it guards the event until the last of them ends; a pending
 * `blocking = false` load keeps only its own view guarded, and a direct read of the request counts only inside that load's context.
 * A pending lazy read has no view: what it reads counts only inside its context.
 */
function staticWindow(context: LoadersContext, event: HamurEvent): StaticWindow | undefined {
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
    loads: 0,
    lazyReads: 0,
    views: new Set(),
    files,
    guard,
    lazyGuard: (what, stack) => (pendingRead(context, window) ? guard : window.before)?.(what, stack),
    before: state.staticGuard,
    unwatch: () => {},
  }
  window.unwatch = watchRequest(event.request, (what, stack) => {
    if (window.loads > 0 || pendingView(context, window) || pendingRead(context, window)) guard(what, stack)
  })
  notes.staticWindow = window
  return window
}

/** Inside a pending `blocking = false` load; without an async context nothing tells it from the render, so any read while one is pending. */
function pendingView(context: LoadersContext, window: StaticWindow): boolean {
  if (window.views.size === 0) return false
  if (!context.requestContext) return true
  const current = requestStore()?.event
  return current !== undefined && window.views.has(current)
}

/** Inside a pending lazy read; without an async context any read while one is pending, as for a view. */
function pendingRead(context: LoadersContext, window: StaticWindow): boolean {
  return window.lazyReads > 0 && (!context.requestContext || requestStore()?.lazyRead === true)
}

function settleStatic(event: HamurEvent, window: StaticWindow): void {
  if (window.loads > 0) return
  const state = eventInternals(event)
  const lazy = window.lazyReads > 0
  if (state.staticGuard === window.guard || state.staticGuard === window.lazyGuard)
    state.staticGuard = lazy ? window.lazyGuard : window.before
  if (lazy || window.views.size > 0) return
  notesOf(event).staticWindow = undefined
  window.unwatch()
}

export function guardStatic(context: LoadersContext, event: HamurEvent, files: () => string[]): () => void {
  const window = staticWindow(context, event)
  if (!window) return () => {}
  for (const file of files()) window.files.add(file)
  if (window.loads++ === 0) eventInternals(event).staticGuard = window.guard
  let closed = false
  return () => {
    if (closed) return
    closed = true
    window.loads--
    settleStatic(event, window)
  }
}

/** The guard of a lazy read, held until the read settles. */
export function guardLazyRead(context: LoadersContext, event: HamurEvent, file: () => string): () => void {
  const window = staticWindow(context, event)
  if (!window) return () => {}
  window.files.add(file())
  window.lazyReads++
  return () => {
    window.lazyReads--
    settleStatic(event, window)
  }
}

/** `detachedLoad`, whose view stays guarded until the `blocking = false` load settles. */
const guardedDetachedLoad =
  (context: LoadersContext, event: HamurEvent) =>
  (route: LoaderRoute): DetachedLoad => {
    const job = detachedLoad(context, event)(route)
    const window = staticWindow(context, event)
    if (!window) return job
    const view = job.context.event!
    if ((route as LazyRoute).loaderFile) window.files.add(loadFileOf(route))
    eventInternals(view).staticGuard = window.guard
    window.views.add(view)
    return {
      ...job,
      end(redirected) {
        window.views.delete(view)
        settleStatic(event, window)
        job.end(redirected)
      },
    }
  }

export async function loadersOf(
  context: LoadersContext,
  event: HamurEvent,
  chain: LoaderRoute[],
  ctx: BaseLoaderContext,
  extra: Pick<RunLoadersOptions, "shared"> = {},
) {
  const options = { fetchDependency, detached: guardedDetachedLoad(context, event), ...extra }
  const release = guardStatic(context, event, () =>
    chain.flatMap((route) => ((route as LazyRoute).loaderFile ? [loadFileOf(route)] : [])),
  )
  try {
    if (!context.serverTiming) return await runLoaders(chain, ctx, options)
    const begin = performance.now()
    const outcomes = await runLoaders(chain, ctx, options)
    if (outcomes.length)
      addServerTiming(event, "loader", performance.now() - begin, outcomes.map((outcome) => outcome.name).join(","))
    return outcomes
  } finally {
    release()
  }
}
