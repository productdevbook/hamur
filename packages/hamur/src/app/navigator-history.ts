import type { Payload, ResolvedRoute } from "../adapter/types.ts"
import { DEFAULT_APP_ID, historyField } from "../shared/app-id.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { stringify } from "../shared/serialize.ts"
import { stripBase } from "../shared/url.ts"
import { logClient } from "./client-log.ts"
import type { History as SessionHistory } from "./history.ts"
import type { createLinkMarks } from "./link-pending.ts"
import type { GoOptions, NavigationState, NavigatorOptions } from "./navigator.ts"
import type { NavigatorHost } from "./navigator-host.ts"
import type { createScrollFocus } from "./navigator-scroll-focus.ts"
import type { Shallow } from "./navigator-shallow.ts"
import { errorRoute, type TableMatch } from "./routes.ts"
import { restoreContainers, type ScrollPosition } from "./scroll.ts"

export interface EntryState {
  hamurKey?: string
  hamurIndex?: number
  hamurScroll?: { x: number; y: number; containers?: ScrollPosition["containers"] }
  hamurState?: Record<string, unknown>
  /** Written by `pushState`/`replaceState`: the key of the entry whose page was on screen. */
  hamurShallow?: string
  /** The path and query of that page, so a pop to the entry repaints the state while the same page is on screen. */
  hamurPage?: string
  /** The entry shows `to` under the URL of its mask. */
  hamurMask?: { to: string; unmaskOnReload: boolean }
  /** The href of the page an intercepting route was shown over. */
  hamurBackground?: string
}

const MAX_STATE = 65_536

/** `state` when the history can hold it: payload-serializable, structured-cloneable and at most `MAX_STATE` characters serialized. */
export function checkedState<T extends Record<string, unknown> | undefined>(state: T): T {
  if (state === undefined) return state
  let size: number
  try {
    structuredClone(state)
    size = stringify(state).length
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E3042",
      `The history state is not serializable: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  if (size > MAX_STATE)
    throw new DiagnosticError(
      "HAMUR_E3042",
      `The history state is ${size} characters serialized; at most ${MAX_STATE} are kept`,
    )
  return state
}

const isBare = (state: Record<string, unknown> | undefined) =>
  state === undefined || (Object.getPrototypeOf(state) === Object.prototype && Reflect.ownKeys(state).length === 0)
/** Two entries' states are the same only when both are empty: they are clones, so anything else may differ. */
export const sameState = (a: Record<string, unknown> | undefined, b: Record<string, unknown> | undefined) =>
  a === b || (isBare(a) && isBare(b))

export type EntryType = NonNullable<ResolvedRoute["navigationType"]>

export const entryState = (state: unknown): EntryState =>
  state && typeof state === "object" ? (state as EntryState) : {}
export const newKey = () => Math.random().toString(36).slice(2)

/**
 * The browser's history; its writes call the `pushState` and `replaceState` of the moment it is made, so the app's wrapped ones never see them.
 * An app sharing its page writes through `History.prototype`, past the wrappers of every app on it.
 */
export function browserHistory(scoped: boolean): SessionHistory {
  const push = scoped ? History.prototype.pushState : history.pushState
  const replace = scoped ? History.prototype.replaceState : history.replaceState
  return {
    get location() {
      return location.href
    },
    get state() {
      return history.state
    },
    push: (href, state) => push.call(history, state, "", href),
    replace: (href, state) => replace.call(history, state, "", href),
    go: (delta) => history.go(delta),
    listen(listener) {
      const onPop = (event: PopStateEvent) => listener(event.state)
      addEventListener("popstate", onPop)
      return () => removeEventListener("popstate", onPop)
    },
  }
}

type ScrollFocus = ReturnType<typeof createScrollFocus>

/**
 * What the history handling reads of `createNavigator`'s closure: the state that changes through getters, the history
 * entry on screen (its key, index, type and the pops in flight), `currentRoute` and `interception` through setters too.
 */
export interface HistoryContext {
  readonly app: NavigatorOptions["app"]
  readonly entries: SessionHistory
  readonly baseURL: string
  readonly scoped: boolean
  readonly browser: boolean
  readonly dom: boolean
  readonly discovery: NavigatorOptions["discovery"]
  readonly cleanups: Array<() => void>
  readonly first: EntryState
  readonly loadType: PerformanceNavigationTiming["type"] | undefined
  readonly rewrittenEntries: Set<string>
  readonly shallowEntries: Map<string, string>
  readonly linkMarks: ReturnType<typeof createLinkMarks> | undefined

  readonly state: NavigationState
  readonly destroyed: boolean
  readonly counter: number
  readonly errorPageRendered: boolean
  readonly rendered: string
  readonly loadedPage: string
  readonly shownPayload: Payload
  readonly scrolls: ScrollFocus["scrolls"]
  readonly scrollSlot: ScrollFocus["scrollSlot"]
  readonly saveScroll: ScrollFocus["saveScroll"]
  readonly scrollFor: ScrollFocus["scrollFor"]
  key: string
  index: number
  at: number
  screenKey: string
  entryType: EntryType
  restoring: number | undefined
  restoreLanded: (() => void) | undefined
  replaying: { index: number; landed: () => void; released?: true } | undefined
  currentRoute: ResolvedRoute | undefined
  interception: NavigatorHost["interception"]

  appLocation(): string
  pageOf(href: string): string
  checkedTarget(to: string, external?: boolean): string
  matchPath(pathname: string): TableMatch | undefined
  onScreen(url: URL): TableMatch | undefined
  go(to: string, options: GoOptions, popstate: boolean, pop?: EntryState, steps?: Set<string>): Promise<void>
  shallow(...args: Parameters<Shallow>): Promise<void>
  cancelPending(): void
  repaint(stale: () => boolean, next: Payload, committed?: () => void): Promise<boolean>
}

export function createHistory(context: HistoryContext) {
  const {
    app,
    entries,
    baseURL,
    scoped,
    browser,
    dom,
    discovery,
    cleanups,
    first,
    loadType,
    rewrittenEntries,
    shallowEntries,
    linkMarks,
    appLocation,
    pageOf,
    checkedTarget,
    matchPath,
    onScreen,
    go,
    shallow,
    cancelPending,
    repaint,
  } = context

  if (dom && !scoped) history.scrollRestoration = "manual"
  entries.replace(entries.location, { ...(entries.state as object), hamurKey: context.key, hamurIndex: context.index })

  function writeEntry(
    href: string,
    replace: boolean | undefined,
    state?: Record<string, unknown>,
    extra?: EntryState,
  ): void {
    const nextKey = newKey()
    const nextIndex = replace ? context.at : context.at + 1
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      ...(state ? { hamurState: state } : {}),
      ...extra,
    })
    context.key = context.screenKey = nextKey
    context.index = context.at = nextIndex
    context.entryType = replace ? "replace" : "push"
  }

  /** `route` with the state, key, navigation type and mask of the history entry on screen. */
  function withEntry(route: ResolvedRoute): ResolvedRoute {
    const entry = entryState(entries.state)
    return {
      ...route,
      state: entry.hamurState ?? {},
      key: context.key,
      navigationType: context.entryType,
      mask: entry.hamurMask || rewrittenEntries.has(context.key) ? maskOf(new URL(appLocation())) : undefined,
    }
  }

  /** The URL of the page on screen: the location, unless a `pushState` entry moved it away from the page. */
  function maskOf(url: URL): string {
    return `${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}${url.hash}`
  }

  function pageURL(): URL {
    return pageOf(appLocation()) === context.rendered
      ? new URL(appLocation())
      : new URL(context.rendered, appLocation())
  }

  /** `pushState` and `replaceState`: a history entry marked as shallow over the page on screen, which repaints with the new state. */
  function writeShallow(to: string, state: Record<string, unknown>, replace: boolean): void {
    if (context.destroyed) return
    checkedState(state)
    const href = to === "" ? appLocation() : new URL(checkedTarget(to), appLocation()).href
    const nextKey = replace ? context.key : newKey()
    const nextIndex = replace ? context.index : context.at + 1
    context.saveScroll()
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      hamurState: state,
      hamurShallow: context.screenKey,
      hamurPage: context.rendered,
    })
    context.key = nextKey
    context.index = nextIndex
    if (!replace) context.at = nextIndex
    context.entryType = replace ? "replace" : "push"
    void showEntryState().catch((error) => logClient("error", error))
  }

  async function showEntryState(): Promise<void> {
    if (!context.currentRoute || context.errorPageRendered) return
    context.currentRoute = withEntry(context.currentRoute)
    const id = context.counter
    await repaint(() => id !== context.counter || context.destroyed, context.shownPayload)
  }

  /** Gives an entry the navigator did not write (a native `#hash` link) a history key; the scroll listener already kept the previous entry's position. */
  function stamp(): EntryState {
    const stamped = { hamurKey: newKey(), hamurIndex: context.at + 1 }
    entries.replace(entries.location, { ...(entries.state as object), ...stamped })
    return stamped
  }

  const onPop = (state: unknown) => {
    let popped = entryState(state)
    const expected = context.restoring
    context.restoring = undefined
    context.restoreLanded?.()
    context.restoreLanded = undefined
    if (context.replaying && popped.hamurIndex === context.replaying.index) {
      const { landed } = context.replaying
      context.replaying = undefined
      context.at = popped.hamurIndex
      return landed()
    }
    // A history.go that leaves the session history fires nothing, so only the popstate landing on the rendered entry is ours.
    if (expected !== undefined && popped.hamurIndex === expected && pageOf(appLocation()) === context.rendered)
      return void (context.at = expected)
    const fresh = !popped.hamurKey
    if (fresh) popped = stamp()
    context.at = popped.hamurIndex ?? context.at
    if (
      popped.hamurShallow !== undefined &&
      (popped.hamurShallow === context.screenKey || popped.hamurPage === context.rendered) &&
      !context.errorPageRendered
    ) {
      cancelPending()
      context.saveScroll()
      context.key = popped.hamurKey!
      context.index = popped.hamurIndex ?? context.index
      context.entryType = "pop"
      context.interception = undefined
      return void showEntryState()
    }
    const mask = popped.hamurMask && new URL(popped.hamurMask.to, appLocation())
    if (mask && (pageOf(mask.href) !== context.rendered || context.errorPageRendered))
      return void go(mask.href, {}, true, popped)
    if (
      popped.hamurBackground !== undefined &&
      pageOf(new URL(popped.hamurBackground, appLocation()).href) !== context.rendered
    )
      return void go(popped.hamurBackground, { intercept: appLocation() }, true, popped)
    const target = new URL(appLocation())
    const shown = mask ? undefined : onScreen(target)
    const same =
      shown &&
      (pageOf(target.href) === context.loadedPage || shallowEntries.get(popped.hamurKey!) === context.loadedPage)
        ? shown
        : undefined
    if (!same && !mask && (shown || pageOf(appLocation()) !== context.rendered))
      return void go(appLocation(), {}, true, popped)
    cancelPending()
    if (!fresh) context.saveScroll()
    const direction = popped.hamurIndex !== undefined && popped.hamurIndex < context.index ? "back" : "forward"
    context.key = context.screenKey = popped.hamurKey!
    context.index = popped.hamurIndex ?? context.index
    context.entryType = "pop"
    const stay = context.currentRoute
    if (
      same &&
      stay &&
      !context.errorPageRendered &&
      !context.interception &&
      pageOf(target.href) === context.rendered &&
      target.hash !== stay.hash
    ) {
      context.currentRoute = withEntry({
        ...stay,
        hash: target.hash,
        fullPath: `${stay.path}${target.search}${target.hash}`,
      })
      if (!sameState(stay.state, context.currentRoute.state))
        void showEntryState().catch((error) => logClient("error", error))
    } else if (same)
      void shallow(context.counter, target, same, undefined, undefined, undefined, undefined, direction).catch(
        (error) => logClient("error", error),
      )
    else if (mask) void showEntryState().catch((error) => logClient("error", error))
    if (fresh) return
    const id = context.counter
    const shownRoute = context.currentRoute ?? errorRoute(target)
    void context.scrollFor(
      { ...shownRoute, hash: target.hash, fullPath: `${shownRoute.path}${target.search}${target.hash}` },
      shownRoute,
      { hash: target.hash, saved: context.scrolls.get(context.scrollSlot(target.pathname)), popstate: true },
      () => id === context.counter,
    )
  }

  // A scoped app writes past every wrapper; a default app's navigator writes through the ones made before it.
  const isNavigatorEntry = (state: unknown) =>
    typeof state === "object" && state !== null && historyField("Key", DEFAULT_APP_ID) in state
  const wrapHistory = (name: "pushState" | "replaceState", original: History["pushState"]) => {
    const wrapped = function (this: History, state: unknown, unused: string, url?: string | URL | null) {
      original.call(history, state, unused, url)
      if (
        context.destroyed ||
        (scoped && (stripBase(new URL(location.href).pathname, baseURL) === undefined || isNavigatorEntry(state)))
      )
        return
      fromApp(name === "replaceState")
    }
    history[name] = wrapped
    cleanups.push(() => {
      if (history[name] === wrapped) history[name] = original
    })
  }

  /** A `history.pushState` or `replaceState` of the app: the entry gets the history key, and the route store follows the new URL. */
  function fromApp(replace: boolean): void {
    context.saveScroll()
    if (!replace) {
      context.key = newKey()
      context.index = context.at = context.at + 1
    }
    context.screenKey = context.key
    context.entryType = replace ? "replace" : "push"
    const state = entries.state && typeof entries.state === "object" ? entries.state : {}
    entries.replace(entries.location, { ...state, hamurKey: context.key, hamurIndex: context.index })
    const url = new URL(appLocation())
    const same = onScreen(url)
    if (same) return void shallow(context.counter, url, same).catch((error) => logClient("error", error))
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || matchPath(url.pathname) || discovery?.unread(path))
      void go(url.href, { replace: true, scroll: false }, false)
  }

  const onHashChange = () => {
    if (entryState(entries.state).hamurKey) return
    const stamped = stamp()
    context.key = context.screenKey = stamped.hamurKey!
    context.index = context.at = stamped.hamurIndex!
    context.entryType = "push"
  }

  function watchHistory(): void {
    cleanups.push(entries.listen(onPop))
    // The navigator's own writes go through `entries`, which kept the originals; the wrappers only see calls from the app.
    if (browser) {
      wrapHistory("pushState", history.pushState)
      wrapHistory("replaceState", history.replaceState)
    }
    if (browser) {
      addEventListener("hashchange", onHashChange)
      cleanups.push(() => removeEventListener("hashchange", onHashChange))
    }

    if (first.hamurScroll && (loadType === "reload" || loadType === "back_forward")) {
      const { x, y } = first.hamurScroll
      const slot = context.scrollSlot(context.rendered.split("?")[0]!)
      context.scrolls.save(slot, { x, y, containers: first.hamurScroll.containers })
      const { containers } = context.scrolls.get(slot)!
      const restore = () => {
        scrollTo(x, y)
        restoreContainers(globalThis.document, containers)
      }
      if (app.hooks) app.hooks.hookOnce("app:mounted", restore)
      else restore()
    }

    if (dom && linkMarks) {
      const unmark = () => linkMarks.clear()
      const remark = (event: Event) => {
        if ((event as PageTransitionEvent).persisted && !context.destroyed) linkMarks.sync(context.state)
      }
      addEventListener("pagehide", unmark)
      addEventListener("pageshow", remark)
      cleanups.push(() => {
        removeEventListener("pagehide", unmark)
        removeEventListener("pageshow", remark)
      })
    }
  }

  return { writeEntry, withEntry, pageURL, writeShallow, showEntryState, watchHistory }
}
