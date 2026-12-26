import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import type { AppErrorSource } from "../../shared/client-reports.ts"
import type { RouteAnnouncerStore } from "../announcer.ts"
import { callAppError } from "../client-error.ts"
import { logClient } from "../client-log.ts"
import { hasHook } from "../../hooks/index.ts"
import { onceScope } from "../once.ts"
import { deciding } from "../deciding.ts"
import { toPageError } from "../error.ts"
import type { createLinkMarks } from "../link-pending.ts"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  HamurNavigationDetail,
  Navigation,
  NavigationType,
} from "../navigation.ts"
import type { EntryState } from "./history.ts"
import { ownParams } from "./payload.ts"
import type { createPrefetch } from "./prefetch.ts"
import type { Attempt, HookChain, NavigationState, NavigatorOptions, Outcome } from "./types.ts"
import type { AfterEachHook, RouterErrorHandler } from "../router-api.ts"
import { errorRoute, type LazyRoute, type PageModule } from "../routes.ts"
import type { NavigatorState } from "./state.ts"

export interface Registered<T> {
  fn: T
}

export function register<T>(list: Array<Registered<T>>, fn: T): () => void {
  const entry = { fn }
  list.push(entry)
  return () => {
    const at = list.indexOf(entry)
    if (at !== -1) list.splice(at, 1)
  }
}

type RouteHookName = "onEnter" | "onStay" | "onLeave"

function callRouteHook(module: PageModule | undefined, name: RouteHookName, route: ResolvedRoute): void {
  const fn = module?.[name]
  if (typeof fn !== "function") return
  try {
    const result = fn(route)
    if (result && typeof (result as Promise<unknown>).then === "function")
      void Promise.resolve(result).catch((error) => logClient("error", error))
  } catch (error) {
    logClient("error", error)
  }
}

/** A record in both chains whose own path params or query changed. */
export const stayChanged = (
  record: LazyRoute,
  previous: Pick<HookChain, "route" | "search">,
  next: Pick<HookChain, "route" | "search">,
) =>
  previous.search !== next.search ||
  ownParams(record).some(
    (name) => JSON.stringify(previous.route.params[name]) !== JSON.stringify(next.route.params[name]),
  )

/** `onLeave` innermost first for the records that left, then outermost first `onEnter` for those that entered and `onStay` for those kept with new own params or query. */
export function runRouteHooks(previous: HookChain | undefined, next: HookChain | undefined): void {
  const before = previous?.records ?? []
  const after = next?.records ?? []
  for (let at = before.length - 1; at >= 0; at--)
    if (!after.includes(before[at]!)) callRouteHook(previous!.modules[at], "onLeave", previous!.route)
  if (!next) return
  after.forEach((record, at) => {
    if (!before.includes(record)) return callRouteHook(next.modules[at], "onEnter", next.route)
    if (stayChanged(record, previous!, next)) callRouteHook(next.modules[at], "onStay", next.route)
  })
}

/** What the navigation state, its attempts and its hooks read of `createNavigator`'s closure: the navigator state, which they read and write. */
export interface AttemptsContext {
  readonly app: NavigatorOptions["app"]
  readonly dom: boolean
  readonly appId: string
  readonly routeAnnouncer: RouteAnnouncerStore | undefined
  readonly linkMarks: ReturnType<typeof createLinkMarks> | undefined
  readonly listeners: Set<() => void>
  readonly waiters: Set<() => void>
  readonly afterHooks: Array<Registered<AfterEachHook>>
  readonly beforeHooks: Array<Registered<BeforeNavigateHook>>
  readonly afterNavigateHooks: Array<Registered<AfterNavigateHook>>
  readonly errorHandlers: Array<Registered<RouterErrorHandler>>
  readonly prefetchChunkGraph: ReturnType<typeof createPrefetch>["prefetchChunkGraph"]

  readonly state: NavigatorState

  now(): number
  noop(): void
  appLocation(): string
  repaint(stale: () => boolean, next: Payload, committed?: () => void): Promise<boolean>
}

export function createAttempts(context: AttemptsContext) {
  const {
    app,
    dom,
    appId,
    routeAnnouncer,
    linkMarks,
    listeners,
    waiters,
    afterHooks,
    beforeHooks,
    afterNavigateHooks,
    errorHandlers,
    prefetchChunkGraph,
    now,
    noop,
    appLocation,
    repaint,
    state,
  } = context
  let exposed = expose(state.navigationState)

  const settled = () => state.navigationState.state === "idle" && state.navigationState.revalidation === undefined

  function untilSettled(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        if (!settled() && !state.destroyed) return
        waiters.delete(check)
        resolve()
      }
      waiters.add(check)
      check()
    })
  }

  function setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void {
    const was = state.navigationState.state
    state.navigationState = { ...next, pending: next.state === "loading" && next.pending === true }
    exposed = expose(state.navigationState)
    state.pendingSince = state.navigationState.pending ? (state.pendingSince ?? Date.now()) : undefined
    if (!state.destroyed) linkMarks?.sync(state.navigationState)
    for (const listener of [...listeners]) listener()
    for (const waiter of [...waiters]) waiter()
    if (was !== next.state && !state.destroyed)
      void app.hooks
        ?.callHook(next.state === "loading" ? "page:loading:start" : "page:loading:end")
        .catch((error) => logClient("error", error))
  }

  /** What `get()` returns for `plain`: its `pending` records the read. */
  function expose(plain: NavigationState): NavigationState {
    const object = { ...plain }
    Object.defineProperty(object, "pending", {
      enumerable: true,
      get() {
        state.pendingRead = true
        return plain.pending
      },
    })
    return Object.freeze(object)
  }

  /** A navigation or refresh takes the next id; it also ends the navigation that runs. */
  function nextId(): number {
    state.restoreLanded?.()
    state.restoreLanded = undefined
    if (state.replaying && !state.replaying.released) {
      state.replaying.landed()
      state.replaying = { index: state.replaying.index, landed: noop, released: true }
    }
    if (state.attempt)
      settle(state.attempt, state.attempt.committed ? { commit: true } : { failure: { type: "superseded" } })
    return ++state.counter
  }

  function openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt {
    let resolve: () => void = noop
    let reject: (reason: unknown) => void = noop
    const complete = new Promise<void>((done, fail) => {
      resolve = done
      reject = fail
    })
    complete.catch(noop)
    const from = state.currentRoute ?? errorRoute(new URL(appLocation()))
    const record: Attempt = {
      from,
      done: false,
      committed: false,
      cancellable: false,
      cancelled: false,
      resolve,
      reject,
      parent,
      once: parent?.once ?? onceScope(),
      fromPath: parent?.fromPath ?? new URL(appLocation()).pathname,
      started: parent?.started ?? now(),
      dataMs: 0,
      chunkMs: 0,
      renderMs: 0,
      nav: undefined as never,
    }
    record.nav = {
      type,
      from,
      to: null,
      ...(type === "popstate" && pop?.hamurIndex !== undefined ? { delta: pop.hamurIndex - state.index } : {}),
      willUnload: false,
      complete,
      cancel() {
        if (record.cancellable) record.cancelled = true
      },
    }
    return record
  }

  /** Ends `nav` once: settles its `complete` (and its parents'), and runs `afterEach` for a commit or a failure once its route is known. */
  function settle(nav: Attempt, outcome: Outcome): void {
    if (nav.done) return
    nav.done = true
    if (nav.announcing !== undefined && !nav.committed) routeAnnouncer?.abort(nav.announcing)
    if (state.attempt === nav) state.attempt = undefined
    for (let at: Attempt | undefined = nav; at; at = at.parent) {
      if ("commit" in outcome) at.resolve()
      else if ("failure" in outcome) at.reject((at.failure = outcome.failure))
      else if ("error" in outcome) at.reject(outcome.error)
    }
    if (!("commit" in outcome || "failure" in outcome) || !nav.to) return
    const failure = "failure" in outcome ? outcome.failure : undefined
    for (const { fn } of [...afterHooks]) {
      try {
        if (failure) fn(nav.to, nav.from, failure)
        else fn(nav.to, nav.from)
      } catch (error) {
        logClient("error", error)
      }
    }
  }

  /** `page:beforeNavigate`, then each `onBeforeNavigate`; true when one of them cancelled. A `hashOnly` navigation runs only its link's own. */
  function beforeNavigate(record: Attempt, hashOnly = false): boolean {
    const { nav } = record
    const { hooks: appHooks } = app
    if (!hashOnly && appHooks) {
      const call = () => appHooks.callHook("page:beforeNavigate", { from: nav.from, to: nav.to, type: nav.type })
      void (hasHook(appHooks, "page:beforeNavigate") ? deciding(call) : call()).catch((error) =>
        logClient("error", error),
      )
    }
    record.cancellable = true
    const hooks = hashOnly ? [] : beforeHooks.map((hook) => hook.fn)
    for (const fn of [...hooks, ...(record.linkBefore ? [record.linkBefore] : [])]) {
      try {
        deciding(() => {
          const given: unknown = fn(nav)
          // Nothing waits for a hook, so a lazy thenable it gives is not started here.
          return given instanceof Promise && given.constructor === Promise ? given : undefined
        })?.catch((error) => logClient("error", error))
      } catch (error) {
        logClient("error", error)
      }
    }
    record.cancellable = false
    if (!hashOnly && !record.cancelled && dispatchNavigation("hamur:beforenavigate", nav)) record.cancelled = true
    return record.cancelled
  }

  /** The DOM event of a hook's moment on `document`; true when a listener cancelled it. */
  function dispatchNavigation(
    name: "hamur:beforenavigate" | "hamur:navigate" | "hamur:afternavigate",
    nav: Navigation,
  ): boolean {
    if (!dom || typeof CustomEvent !== "function" || typeof document?.dispatchEvent !== "function") return false
    const detail: HamurNavigationDetail = {
      type: nav.type,
      from: nav.from?.fullPath ?? null,
      to: nav.to?.fullPath ?? null,
      ...(nav.delta === undefined ? {} : { delta: nav.delta }),
      appId,
    }
    try {
      return !document.dispatchEvent(new CustomEvent(name, { detail, cancelable: name === "hamur:beforenavigate" }))
    } catch (error) {
      logClient("error", error)
      return false
    }
  }

  function afterNavigate(nav: Navigation): void {
    prefetchChunkGraph()
    for (const { fn } of [...afterNavigateHooks]) {
      try {
        fn(nav)
      } catch (error) {
        logClient("error", error)
      }
    }
    dispatchNavigation("hamur:afternavigate", nav)
  }

  function routeHooks(next: HookChain | undefined): void {
    const previous = state.hookChain
    state.hookChain = next
    state.guardChain = next
    if (previous?.loading) void previous.loading.then(() => runRouteHooks(previous, next))
    else runRouteHooks(previous, next)
  }

  /** `app:error` and the `onError` handlers for an error a navigation shows or reloads for. */
  function navigationError(raw: unknown, source: AppErrorSource, to: ResolvedRoute | undefined): void {
    const error = toPageError(raw)
    callAppError(app, error, source)
    for (const { fn } of [...errorHandlers]) {
      try {
        fn(error, to)
      } catch (handlerError) {
        logClient("error", handlerError)
      }
    }
  }

  /** The navigation that left its pending tree on screen ended without painting, so the page on screen paints again. */
  function restoreScreen(): void {
    if (!state.pendingShown || state.unloading || state.destroyed) return
    const id = state.counter
    void repaint(() => id !== state.counter || state.destroyed, state.shownPayload).catch((error) =>
      logClient("error", error),
    )
  }

  function cancelPending(): void {
    state.navigations++
    nextId()
    restoreScreen()
    state.unpainted = false
    state.controller?.abort()
    if (!settled()) setState({ state: "idle" })
  }

  return {
    settled,
    untilSettled,
    setState,
    nextId,
    openAttempt,
    settle,
    beforeNavigate,
    dispatchNavigation,
    afterNavigate,
    routeHooks,
    navigationError,
    restoreScreen,
    cancelPending,
    get exposed() {
      return exposed
    },
  }
}
