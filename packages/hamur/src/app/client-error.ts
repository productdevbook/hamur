import type { Hooks } from "../hooks/index.ts"
import { chunkPrefix } from "../shared/app-id.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import { logClient } from "./client-log.ts"
import { isHamurError, toHamurError, toPageError, type ErrorStore, type HamurError } from "./error.ts"
import type { AppHooks } from "./hooks.ts"

export interface ClientErrorApp {
  hooks?: Hooks<AppHooks>
  error?: ErrorStore
}

export interface ReportClientErrorOptions {
  render: boolean
  /** Defaults to `render` when `render` is true, else `hook`. */
  source?: AppErrorSource
}

type RenderFailureHandler = (thrown: unknown) => void

const handlers = new WeakMap<object, RenderFailureHandler>()
const shown = new WeakSet<object>()
const reported = new WeakSet<object>()
let reporting = false
const listening = new WeakSet<object>()

/** True while `reportClientError` hands an error to `app.error.show`, which must not call `app:error` again. */
export function isReporting(): boolean {
  return reporting
}

/** Marks an error `showError` raised during an adapter's `update`: the navigator shows its page, so a root boundary reporting it again changes nothing. */
export function markShown(error: object): void {
  shown.add(error)
}

export function setRenderFailureHandler(app: object, handler: RenderFailureHandler): void {
  handlers.set(app, handler)
}

/** A `HamurError` below 500 is something the app throws on purpose (a 404 from a catch-all page), not a crash. */
function isExpected(error: unknown): error is HamurError {
  return isHamurError(error) && error.status < 500
}

function logExpected(error: HamurError): void {
  if ((import.meta as { dev?: boolean }).dev) logClient("warn", `[hamur] ${error.status} ${error.message}`)
}

// `reportError` logs like an uncaught error and reaches the dev overlay's `window` listener.
export function logRenderFailure(error: unknown): void {
  if (isExpected(error)) return logExpected(error)
  if (typeof reportError === "function") reportError(error)
  else logClient("error", error)
}

/** Logs an error that is about to be shown on the error page and was not thrown by a render. */
export function logShownError(error: unknown): void {
  if (isExpected(error)) return logExpected(error)
  logClient("error", error)
}

export function callAppError(app: ClientErrorApp, error: HamurError, source: AppErrorSource, island?: string): void {
  reported.add(error)
  if (typeof error.cause === "object" && error.cause !== null) reported.add(error.cause)
  void app.hooks
    ?.callHook("app:error", error, island === undefined ? { source } : { source, island })
    .catch((hookError) => logClient("error", hookError))
}

export function reportClientError(
  app: ClientErrorApp,
  thrown: unknown,
  { render, source = render ? "render" : "hook" }: ReportClientErrorOptions,
): void {
  if (typeof thrown === "object" && thrown !== null && shown.has(thrown)) return
  const error = toPageError(thrown)
  callAppError(app, error, source)
  if (!render) {
    if (isHamurError(thrown) && thrown.fatal) show(app, error)
    return
  }
  const handler = handlers.get(app)
  if (handler) return handler(thrown)
  logRenderFailure(thrown)
  show(app, error)
}

/** The island call a failure is reported under: the last one the islands runtime made on the element. */
export type IslandPhase = "hydrate" | "mount" | "update"

interface IslandRun {
  /** Written back when the island fails: the element's children as the runtime first met it, or as they were just before the last update. */
  nodes: Node[]
  phase: IslandPhase
  unmount?: (el: Element) => void
  failed?: boolean
}

const islandRuns = new WeakMap<Element, IslandRun>()

function islandRun(el: Element): IslandRun {
  let run = islandRuns.get(el)
  if (!run) islandRuns.set(el, (run = { nodes: [...el.childNodes], phase: "hydrate" }))
  return run
}

/**
 * Records the call the runtime is about to make, or is loading for; `unmount` is the `unmountIsland` of the entry that makes it.
 * The first record of an element takes the nodes it holds, and so does each update.
 */
export function noteIslandCall(el: Element, phase: IslandPhase, unmount?: (el: Element) => void): void {
  const run = islandRun(el)
  if (phase === "update") run.nodes = [...el.childNodes]
  run.phase = phase
  if (unmount) run.unmount = unmount
}

/** True once the island of `el` failed: it is neither updated nor started again. */
export function islandFailed(el: Element): boolean {
  return islandRuns.get(el)?.failed === true
}

/** What follows `islands/` in the element's `component` attribute: `Counter`, `vue/Like`. */
function islandName(el: Element): string {
  const component = el.getAttribute("component") ?? ""
  const prefix = `${chunkPrefix()}islands/`
  return component.startsWith(prefix) ? component.slice(prefix.length) : component
}

/**
 * A client error of the island in `el`: `app:error` with source `island` and the island's name. A failure (`render`) is logged
 * as `Island <name> failed to <phase>` with the thrown value as `cause`, and the island is unmounted in a microtask and given back
 * the nodes its element held before its first call, or just before its last update; the page and the other islands stay. A fatal
 * `HamurError` shows the error page.
 */
export function reportIslandError(
  app: ClientErrorApp,
  el: Element,
  thrown: unknown,
  { render }: { render: boolean },
): void {
  const run = islandRun(el)
  if (run.failed) return
  // An error `app:error` already heard, as a root hook's report of it before it failed the island, is not heard again.
  const known = typeof thrown === "object" && thrown !== null && (reported.has(thrown) || shown.has(thrown))
  const fatal = isHamurError(thrown) && thrown.fatal
  if (!known) {
    const error = toHamurError(thrown)
    callAppError(app, error, "island", islandName(el))
    if (fatal) show(app, error)
  }
  if (!render) return
  run.failed = true
  if (fatal) return
  const log = new Error(`Island ${islandName(el)} failed to ${run.phase}`, { cause: thrown })
  reported.add(log)
  if (typeof reportError === "function") reportError(log)
  else logClient("error", log)
  queueMicrotask(() => {
    try {
      run.unmount?.(el)
    } catch (unmountError) {
      logClient("error", unmountError)
    }
    el.replaceChildren(...run.nodes)
  })
}

/**
 * Once per page, `window` `error` and `unhandledrejection` call `app:error`; they neither prevent the default nor show the error page. An error `callAppError` already handled is skipped, since `reportError` raises the same event for it.
 * With `assetBases`, an `appId` app's, only an error whose file or stack lies under one of them is the app's.
 */
export function listenForWindowErrors(app: ClientErrorApp, assetBases?: readonly string[]): void {
  if (listening.has(app)) return
  listening.add(app)
  const ours = (...texts: unknown[]) =>
    !assetBases || texts.some((text) => typeof text === "string" && assetBases.some((base) => text.includes(base)))
  const call = (thrown: unknown, source: AppErrorSource) => {
    if (typeof thrown === "object" && thrown !== null && reported.has(thrown)) return
    callAppError(app, toHamurError(thrown), source)
  }
  const stackOf = (thrown: unknown) =>
    typeof thrown === "object" && thrown !== null ? (thrown as { stack?: unknown }).stack : undefined
  addEventListener("error", ((event: { error?: unknown; message?: unknown; filename?: unknown }) => {
    if (ours(event.filename, stackOf(event.error))) call(event.error ?? event.message, "window")
  }) as (event: Event) => void)
  addEventListener("unhandledrejection", ((event: { reason?: unknown }) => {
    if (ours(stackOf(event.reason))) call(event.reason, "rejection")
  }) as (event: Event) => void)
}

function show(app: ClientErrorApp, error: HamurError): void {
  reporting = true
  try {
    app.error?.show(error)
  } finally {
    reporting = false
  }
}
