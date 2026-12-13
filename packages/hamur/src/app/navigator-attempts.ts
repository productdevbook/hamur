import type { Payload, ResolvedRoute } from "../adapter/types.ts"
import type { AppErrorSource } from "../shared/client-reports.ts"
import type { RouteAnnouncerStore } from "./announcer.ts"
import { callAppError } from "./client-error.ts"
import { logClient } from "./client-log.ts"
import { toPageError } from "./error.ts"
import type { ClientFeatures } from "./features.ts"
import type { createLinkMarks } from "./link-pending.ts"
import type {
  AfterNavigateHook,
  BeforeNavigateHook,
  HamurNavigationDetail,
  Navigation,
  NavigateHook,
  NavigationType,
} from "./navigation.ts"
import type { EntryState } from "./navigator-history.ts"
import { ownParams } from "./navigator-payload.ts"
import type { createPrefetch } from "./navigator-prefetch.ts"
import type {
  Attempt,
  HookChain,
  NavigationState,
  NavigatorOptions,
  Outcome,
  PaintedPage,
  PendingGate,
  PendingStart,
} from "./navigator-types.ts"
import type { AfterEachHook, RouterErrorHandler } from "./router-api.ts"
import { errorRoute, loadPending, type LazyRoute, type PageModule, type TableMatch } from "./routes.ts"

const DEFAULT_PENDING_MS = 1000
const DEFAULT_PENDING_MIN_MS = 500

const validMs = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0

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

/** What the navigation state, its attempts, its hooks and its pending timer read of `createNavigator`'s closure: its state through getters, the state they write through setters. */
export interface AttemptsContext {
  readonly app: NavigatorOptions["app"]
  readonly features: ClientFeatures
  readonly navigation: NavigatorOptions["navigation"]
  readonly dom: boolean
  readonly appId: string
  readonly routeAnnouncer: RouteAnnouncerStore | undefined
  readonly linkMarks: ReturnType<typeof createLinkMarks> | undefined
  readonly listeners: Set<() => void>
  readonly waiters: Set<() => void>
  readonly afterHooks: Array<Registered<AfterEachHook>>
  readonly beforeHooks: Array<Registered<BeforeNavigateHook>>
  readonly navigateHooks: Array<Registered<NavigateHook>>
  readonly afterNavigateHooks: Array<Registered<AfterNavigateHook>>
  readonly errorHandlers: Array<Registered<RouterErrorHandler>>
  readonly prefetchChunkGraph: ReturnType<typeof createPrefetch>["prefetchChunkGraph"]

  readonly destroyed: boolean
  readonly currentRoute: ResolvedRoute | undefined
  readonly index: number
  readonly unloading: boolean
  readonly shownPayload: Payload
  readonly paintedPage: PaintedPage | undefined
  readonly pendingShown: boolean
  readonly errorPageRendered: boolean
  readonly controller: AbortController | undefined
  state: NavigationState
  counter: number
  navigations: number
  restoreLanded: (() => void) | undefined
  replaying: { index: number; landed: () => void; released?: true } | undefined
  attempt: Attempt | undefined
  hookChain: HookChain | undefined
  guardChain: HookChain | undefined
  unpainted: boolean

  now(): number
  noop(): void
  appLocation(): string
  repaint(stale: () => boolean, next: Payload, committed?: () => void): Promise<boolean>
}

export function createAttempts(context: AttemptsContext) {
  const {
    app,
    features,
    navigation,
    dom,
    appId,
    routeAnnouncer,
    linkMarks,
    listeners,
    waiters,
    afterHooks,
    beforeHooks,
    navigateHooks,
    afterNavigateHooks,
    errorHandlers,
    prefetchChunkGraph,
    now,
    noop,
    appLocation,
    repaint,
  } = context
  /** `pending` was read through `get()`; never reset, as a page that read it once may show it again. */
  let pendingRead = false
  let exposed = expose(context.state)
  let pendingSince: number | undefined

  const settled = () => context.state.state === "idle" && context.state.revalidation === undefined

  function setState(next: Omit<NavigationState, "pending"> & { pending?: boolean }): void {
    const was = context.state.state
    context.state = { ...next, pending: next.state === "loading" && next.pending === true }
    exposed = expose(context.state)
    pendingSince = context.state.pending ? (pendingSince ?? Date.now()) : undefined
    if (!context.destroyed) linkMarks?.sync(context.state)
    for (const listener of [...listeners]) listener()
    for (const waiter of [...waiters]) waiter()
    if (was !== next.state && !context.destroyed)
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
        pendingRead = true
        return plain.pending
      },
    })
    return Object.freeze(object)
  }

  /** A navigation or refresh takes the next id; it also ends the navigation that runs. */
  function nextId(): number {
    context.restoreLanded?.()
    context.restoreLanded = undefined
    if (context.replaying && !context.replaying.released) {
      context.replaying.landed()
      context.replaying = { index: context.replaying.index, landed: noop, released: true }
    }
    if (context.attempt)
      settle(context.attempt, context.attempt.committed ? { commit: true } : { failure: { type: "superseded" } })
    return ++context.counter
  }

  function openAttempt(type: NavigationType, pop: EntryState | undefined, parent: Attempt | undefined): Attempt {
    let resolve: () => void = noop
    let reject: (reason: unknown) => void = noop
    const complete = new Promise<void>((done, fail) => {
      resolve = done
      reject = fail
    })
    complete.catch(noop)
    const from = context.currentRoute ?? errorRoute(new URL(appLocation()))
    const record: Attempt = {
      from,
      done: false,
      committed: false,
      cancellable: false,
      cancelled: false,
      resolve,
      reject,
      parent,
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
      ...(type === "popstate" && pop?.hamurIndex !== undefined ? { delta: pop.hamurIndex - context.index } : {}),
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
    if (context.attempt === nav) context.attempt = undefined
    for (let at: Attempt | undefined = nav; at; at = at.parent) {
      if ("commit" in outcome) at.resolve()
      else if ("failure" in outcome) at.reject(outcome.failure)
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

  /** `page:beforeNavigate`, then each `onBeforeNavigate`; true when one of them cancelled. */
  function beforeNavigate(record: Attempt): boolean {
    const { nav } = record
    void app.hooks
      ?.callHook("page:beforeNavigate", { from: nav.from, to: nav.to, type: nav.type })
      .catch((error) => logClient("error", error))
    record.cancellable = true
    for (const fn of [...beforeHooks.map((hook) => hook.fn), ...(record.linkBefore ? [record.linkBefore] : [])]) {
      try {
        fn(nav)
      } catch (error) {
        logClient("error", error)
      }
    }
    record.cancellable = false
    if (!record.cancelled && dispatchNavigation("hamur:beforenavigate", nav)) record.cancelled = true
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

  /** Each `onNavigate`; a promise when one returned one. */
  function onNavigateHooks(nav: Navigation): Promise<unknown> | undefined {
    const waits: Promise<unknown>[] = []
    for (const { fn } of [...navigateHooks]) {
      try {
        const result = fn(nav)
        if (result && typeof (result as Promise<void>).then === "function")
          waits.push(Promise.resolve(result).catch((error) => logClient("error", error)))
      } catch (error) {
        logClient("error", error)
      }
    }
    dispatchNavigation("hamur:navigate", nav)
    return waits.length ? Promise.all(waits) : undefined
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
    const previous = context.hookChain
    context.hookChain = next
    context.guardChain = next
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
    if (!context.pendingShown || context.unloading || context.destroyed) return
    const id = context.counter
    void repaint(() => id !== context.counter || context.destroyed, context.shownPayload).catch((error) =>
      logClient("error", error),
    )
  }

  /** Started with a navigation to `match`; `undefined` without the pending-components feature, when its first page not on the painted page has no pending component, or the screen shows an error. */
  function startPending(match: TableMatch, gate: PendingGate): PendingStart | undefined {
    const screen = context.paintedPage
    if (!features.pendingComponents || !screen || context.errorPageRendered) return undefined
    const value = (params: ResolvedRoute["params"], name: string) => JSON.stringify(params[name] ?? null)
    const at = match.chain.findIndex(
      (record, index) =>
        record.name !== screen.names[index] ||
        ownParams(record).some((name) => value(match.params, name) !== value(screen.params, name)),
    )
    const record = match.chain[at]
    if (!record?.pending) return undefined
    return { screen, at, component: loadPending(record).catch(() => undefined), elapsed: gate.turned }
  }

  /** Turns `pending` true `pendingMs` after `started` while `live()`; the timer ends with any of `signals`. */
  function openPending(begin: number, live: () => boolean, signals: AbortSignal[]): PendingGate {
    const configured = navigation?.pendingMs
    let ms = validMs(configured) ? configured : DEFAULT_PENDING_MS
    let started = begin
    let paused = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let turn: () => void = noop
    const turned = new Promise<void>((resolve) => (turn = resolve))
    const fire = () => {
      timer = undefined
      if (!live() || paused || context.state.state !== "loading") return
      if (!context.state.pending) setState({ ...context.state, pending: true })
      turn()
    }
    const arm = () => {
      clearTimeout(timer)
      timer = undefined
      if (!live() || paused) return
      const wait = started + ms - Date.now()
      if (wait <= 0) fire()
      else timer = setTimeout(fire, wait)
    }
    for (const signal of signals) signal.addEventListener("abort", () => clearTimeout(timer), { once: true })
    arm()
    return {
      turned,
      setMs(value) {
        if (!validMs(value) || value === ms) return
        ms = value
        arm()
      },
      pause() {
        paused = true
        clearTimeout(timer)
        timer = undefined
      },
      resume() {
        paused = false
        started = Date.now()
        arm()
      },
    }
  }

  /** Resolves once `minMs` passed since `pending` turned true, or at once when it did not turn true, nothing shows the pending state or `signal` aborts. */
  function holdPending(minMs: unknown, signal: AbortSignal): Promise<void> | undefined {
    if (
      !context.state.pending ||
      pendingSince === undefined ||
      signal.aborted ||
      !(context.pendingShown || pendingRead)
    )
      return undefined
    const wait =
      pendingSince + (validMs(minMs) ? minMs : (navigation?.pendingMinMs ?? DEFAULT_PENDING_MIN_MS)) - Date.now()
    if (wait <= 0) return undefined
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        signal.removeEventListener("abort", done)
        resolve()
      }
      const timer = setTimeout(done, wait)
      signal.addEventListener("abort", done, { once: true })
    })
  }

  function cancelPending(): void {
    context.navigations++
    nextId()
    restoreScreen()
    context.unpainted = false
    context.controller?.abort()
    if (!settled()) setState({ state: "idle" })
  }

  return {
    settled,
    setState,
    nextId,
    openAttempt,
    settle,
    beforeNavigate,
    onNavigateHooks,
    afterNavigate,
    routeHooks,
    navigationError,
    restoreScreen,
    startPending,
    openPending,
    holdPending,
    cancelPending,
    get exposed() {
      return exposed
    },
  }
}
