import type { Payload, ResolvedRoute } from "../../adapter/types.ts"
import { DEFAULT_APP_ID, historyField } from "../../shared/app-id.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E3042 } from "../../shared/diagnostics/client/HAMUR_E3042.ts"
import { stringify } from "../../shared/stringify.ts"
import { stripBase } from "../../shared/url.ts"
import { logClient } from "../client-log.ts"
import { animatedByBrowser, newKey, type History as SessionHistory } from "../history.ts"
import type { createLinkMarks } from "../link-pending.ts"
import type { GoOptions, NavigatorOptions } from "./index.ts"
import type { createScrollFocus } from "./scroll-focus.ts"
import type { Shallow } from "./shallow.ts"
import { errorRoute, type TableMatch } from "../routes.ts"
import { hashId, restoreContainers, takeEarlyScroll } from "../scroll.ts"
import type { NavigatorState } from "./state.ts"

export interface EntryState {
  hamurKey?: string
  hamurIndex?: number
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
    throw new DiagnosticError(HAMUR_E3042, {
      reason: `not serializable: ${error instanceof Error ? error.message : String(error)}`,
    })
  }
  if (size > MAX_STATE)
    throw new DiagnosticError(HAMUR_E3042, { reason: `${size} characters serialized, at most ${MAX_STATE}` })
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
      const onPop = (event: PopStateEvent) => listener(event.state, animatedByBrowser(event))
      addEventListener("popstate", onPop)
      return () => removeEventListener("popstate", onPop)
    },
  }
}

type ScrollFocus = ReturnType<typeof createScrollFocus>

/**
 * What the history handling reads of `createNavigator`'s closure: the navigator state, whose history entry on screen
 * (its key, index, type and the pops in flight), `currentRoute` and `interception` it writes too.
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
  /** The entry on screen is not the one the app started at: a back or forward came before the navigator listened. */
  readonly moved: boolean
  readonly loadType: PerformanceNavigationTiming["type"] | undefined
  readonly rewrittenEntries: Set<string>
  readonly shallowEntries: Map<string, string>
  readonly linkMarks: ReturnType<typeof createLinkMarks> | undefined

  readonly state: NavigatorState
  /** An intercepting page closes. */
  uncovered(): void
  closeStyles(id: number): void
  readonly scrolls: ScrollFocus["scrolls"]
  readonly scrollSlot: ScrollFocus["scrollSlot"]
  readonly saveScroll: ScrollFocus["saveScroll"]
  readonly scrollFor: ScrollFocus["scrollFor"]

  appLocation(): string
  pageOf(href: string): string
  checkedTarget(to: string, external?: boolean): string
  matchPath(pathname: string): TableMatch | undefined
  onScreen(url: URL): TableMatch | undefined
  go(to: string, options: GoOptions, popstate: boolean, pop?: EntryState, hops?: number): Promise<unknown>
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
    moved,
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
    state,
  } = context

  /** The app restores scroll positions while it runs; `"auto"` as the document unloads, so the next one is painted where this one was. */
  function scrollRestoration(mode: ScrollRestoration): void {
    if (dom && !scoped) history.scrollRestoration = mode
  }
  scrollRestoration("manual")
  if (!moved)
    entries.replace(entries.location, { ...(entries.state as object), hamurKey: state.key, hamurIndex: state.index })

  function writeEntry(
    href: string,
    replace: boolean | undefined,
    data?: Record<string, unknown>,
    extra?: EntryState,
  ): void {
    // An unload that was cancelled left the entry with "auto", which a push would copy.
    scrollRestoration("manual")
    const nextKey = newKey()
    const nextIndex = replace ? state.at : state.at + 1
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      ...(data ? { hamurState: data } : {}),
      ...extra,
    })
    state.key = state.screenKey = nextKey
    state.index = state.at = nextIndex
    state.entryType = replace ? "replace" : "push"
  }

  /** `route` with the state, key, navigation type and mask of the history entry on screen. */
  function withEntry(route: ResolvedRoute): ResolvedRoute {
    const entry = entryState(entries.state)
    return {
      ...route,
      state: entry.hamurState ?? {},
      key: state.key,
      navigationType: state.entryType,
      mask: entry.hamurMask || rewrittenEntries.has(state.key) ? maskOf(new URL(appLocation())) : undefined,
    }
  }

  /** The URL of the page on screen: the location, unless a `pushState` entry moved it away from the page. */
  function maskOf(url: URL): string {
    return `${stripBase(url.pathname, baseURL) ?? url.pathname}${url.search}${url.hash}`
  }

  function pageURL(): URL {
    return pageOf(appLocation()) === state.rendered ? new URL(appLocation()) : new URL(state.rendered, appLocation())
  }

  /** `pushState` and `replaceState`: a history entry marked as shallow over the page on screen, which repaints with the new state. */
  function writeShallow(to: string, data: Record<string, unknown>, replace: boolean): void {
    if (state.destroyed) return
    checkedState(data)
    const href = to === "" ? appLocation() : new URL(checkedTarget(to), appLocation()).href
    const nextKey = replace ? state.key : newKey()
    const nextIndex = replace ? state.index : state.at + 1
    context.saveScroll()
    ;(replace ? entries.replace : entries.push)(href, {
      hamurKey: nextKey,
      hamurIndex: nextIndex,
      hamurState: data,
      hamurShallow: state.screenKey,
      hamurPage: state.rendered,
    })
    state.key = nextKey
    state.index = nextIndex
    if (!replace) state.at = nextIndex
    state.entryType = replace ? "replace" : "push"
    void showEntryState().catch((error) => logClient("error", error))
  }

  async function showEntryState(closing = false): Promise<void> {
    if (!state.currentRoute || state.errorPageRendered) return
    state.currentRoute = withEntry(state.currentRoute)
    const id = state.counter
    const painted = await repaint(() => id !== state.counter || state.destroyed, state.shownPayload)
    if (closing && painted) context.closeStyles(id)
  }

  /** Gives an entry the navigator did not write (a native `#hash` link) a history key; the scroll listener already kept the previous entry's position. */
  function stamp(): EntryState {
    const stamped = { hamurKey: newKey(), hamurIndex: state.at + 1 }
    entries.replace(entries.location, { ...(entries.state as object), ...stamped })
    return stamped
  }

  const onPop = (data: unknown, uaTransition = false) => {
    const goOptions: GoOptions = uaTransition ? { uaTransition } : {}
    scrollRestoration("manual")
    let popped = entryState(data)
    const expected = state.restoring
    state.restoring = undefined
    state.restoreLanded?.()
    state.restoreLanded = undefined
    if (state.replaying && popped.hamurIndex === state.replaying.index) {
      const { landed } = state.replaying
      state.replaying = undefined
      state.at = popped.hamurIndex
      return landed()
    }
    // A history.go that leaves the session history fires nothing, so only the popstate landing on the rendered entry is ours.
    if (expected !== undefined && popped.hamurIndex === expected && pageOf(appLocation()) === state.rendered)
      return void (state.at = expected)
    const fresh = !popped.hamurKey
    if (fresh) popped = stamp()
    state.at = popped.hamurIndex ?? state.at
    if (
      popped.hamurShallow !== undefined &&
      (popped.hamurShallow === state.screenKey || popped.hamurPage === state.rendered) &&
      !state.errorPageRendered
    ) {
      cancelPending()
      context.saveScroll()
      state.key = popped.hamurKey!
      state.index = popped.hamurIndex ?? state.index
      state.entryType = "pop"
      const closing = !!state.interception
      if (closing) context.uncovered()
      state.interception = undefined
      return void showEntryState(closing)
    }
    const mask = popped.hamurMask && new URL(popped.hamurMask.to, appLocation())
    if (mask && (pageOf(mask.href) !== state.rendered || state.errorPageRendered))
      return void go(mask.href, goOptions, true, popped)
    if (
      popped.hamurBackground !== undefined &&
      pageOf(new URL(popped.hamurBackground, appLocation()).href) !== state.rendered
    )
      return void go(popped.hamurBackground, { ...goOptions, intercept: appLocation() }, true, popped)
    const target = new URL(appLocation())
    const shown = mask ? undefined : onScreen(target)
    const same =
      shown && (pageOf(target.href) === state.loadedPage || shallowEntries.get(popped.hamurKey!) === state.loadedPage)
        ? shown
        : undefined
    if (!same && !mask && (shown || pageOf(appLocation()) !== state.rendered))
      return void go(appLocation(), goOptions, true, popped)
    cancelPending()
    if (!fresh) context.saveScroll()
    const direction = popped.hamurIndex !== undefined && popped.hamurIndex < state.index ? "back" : "forward"
    state.key = state.screenKey = popped.hamurKey!
    state.index = popped.hamurIndex ?? state.index
    state.entryType = "pop"
    const stay = state.currentRoute
    if (
      same &&
      stay &&
      !state.errorPageRendered &&
      !state.interception &&
      pageOf(target.href) === state.rendered &&
      target.hash !== stay.hash
    ) {
      state.currentRoute = withEntry({
        ...stay,
        hash: target.hash,
        fullPath: `${stay.path}${target.search}${target.hash}`,
      })
      if (!sameState(stay.state, state.currentRoute.state))
        void showEntryState().catch((error) => logClient("error", error))
    } else if (same)
      void shallow(
        state.counter,
        target,
        same,
        undefined,
        undefined,
        undefined,
        undefined,
        uaTransition ? undefined : direction,
      ).catch((error) => logClient("error", error))
    else if (mask) void showEntryState().catch((error) => logClient("error", error))
    if (fresh) return
    const id = state.counter
    const shownRoute = state.currentRoute ?? errorRoute(target)
    void context.scrollFor(
      { ...shownRoute, hash: target.hash, fullPath: `${shownRoute.path}${target.search}${target.hash}` },
      shownRoute,
      { hash: target.hash, saved: context.scrolls.get(context.scrollSlot(target.pathname)), popstate: true },
      () => id === state.counter,
    )
  }

  // A scoped app writes past every wrapper; a default app's navigator writes through the ones made before it.
  const isNavigatorEntry = (state: unknown) =>
    typeof state === "object" && state !== null && historyField("Key", DEFAULT_APP_ID) in state
  const wrapHistory = (name: "pushState" | "replaceState", original: History["pushState"]) => {
    const wrapped = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
      original.call(history, data, unused, url)
      if (
        state.destroyed ||
        (scoped && (stripBase(new URL(location.href).pathname, baseURL) === undefined || isNavigatorEntry(data)))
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
      state.key = newKey()
      state.index = state.at = state.at + 1
    }
    state.screenKey = state.key
    state.entryType = replace ? "replace" : "push"
    const current = entries.state && typeof entries.state === "object" ? entries.state : {}
    entries.replace(entries.location, { ...current, hamurKey: state.key, hamurIndex: state.index })
    const url = new URL(appLocation())
    const same = onScreen(url)
    if (same) return void shallow(state.counter, url, same).catch((error) => logClient("error", error))
    const path = stripBase(url.pathname, baseURL)
    if (path === undefined || matchPath(url.pathname) || discovery?.unread(path))
      void go(url.href, { replace: true, scroll: false }, false)
  }

  const onHashChange = () => {
    if (entryState(entries.state).hamurKey) return
    const stamped = stamp()
    state.key = state.screenKey = stamped.hamurKey!
    state.index = state.at = stamped.hamurIndex!
    state.entryType = "push"
  }

  function watchHistory(ready: Promise<void>): void {
    cleanups.push(entries.listen(onPop))
    if (moved) {
      const id = state.counter
      void ready.then(() => {
        if (!state.destroyed && state.counter === id) onPop(entries.state)
      })
    }
    // The navigator's own writes go through `entries`, which kept the originals; the wrappers only see calls from the app.
    if (browser) {
      wrapHistory("pushState", history.pushState)
      wrapHistory("replaceState", history.replaceState)
    }
    if (browser) {
      addEventListener("hashchange", onHashChange)
      cleanups.push(() => removeEventListener("hashchange", onHashChange))
    }

    const early = takeEarlyScroll()
    // The entry `loadHref` wrote: a browser does not scroll a reloaded document to its `#hash`.
    const hashLoad = browser && loadType === "reload" && first.hamurKey === undefined && location.hash !== ""
    const saved =
      !hashLoad && (loadType === "reload" || loadType === "back_forward")
        ? context.scrolls.get(context.scrollSlot(state.rendered.split("?")[0]!))
        : undefined
    if (saved) {
      const restore = () => {
        if (!early || (!early.reached && scrollX === early.at.x && scrollY === early.at.y))
          scrollTo({ left: saved.x, top: saved.y, behavior: "instant" })
        restoreContainers(globalThis.document, saved.containers, { untouched: true })
      }
      if (app.hooks) app.hooks.hookOnce("app:mounted", restore)
      else restore()
    } else if (hashLoad) {
      const toHash = () => {
        if (!scrollY) document.getElementById(hashId(location.hash))?.scrollIntoView()
      }
      if (app.hooks) app.hooks.hookOnce("app:mounted", toHash)
      else toHash()
    }

    if (dom && linkMarks) {
      const unmark = () => linkMarks.clear()
      const remark = (event: Event) => {
        if ((event as PageTransitionEvent).persisted && !state.destroyed) linkMarks.sync(state.navigationState)
      }
      addEventListener("pagehide", unmark)
      addEventListener("pageshow", remark)
      cleanups.push(() => {
        removeEventListener("pagehide", unmark)
        removeEventListener("pageshow", remark)
      })
    }
  }

  return { writeEntry, withEntry, pageURL, writeShallow, showEntryState, watchHistory, scrollRestoration }
}
