import type { ResolvedRoute } from "../adapter/types.ts"
import { logClient } from "./client-log.ts"
import type { NavigationGuard } from "./router-api.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3012 } from "../shared/diagnostics/client/HAMUR_W3012.ts"

export type NavigationType = "enter" | "link" | "goto" | "popstate" | "form" | "leave"

/** One client navigation as the navigation hooks see it. */
export interface Navigation {
  type: NavigationType
  /** `null` for `enter`. */
  from: ResolvedRoute | null
  /** `null` for `leave` and for a target that is not a page (a full load). */
  to: ResolvedRoute | null
  /** `popstate`: the target entry's history index minus the current one. */
  delta?: number
  /** `leave`, or a navigation that ends in a full load. */
  willUnload: boolean
  /** Resolves after the commit; rejects with a `NavigationFailure` or the error shown. */
  complete: Promise<void>
  /** Stops the navigation; only an `onBeforeNavigate` function may call it. */
  cancel(): void
}

/** `detail` of the `hamur:beforenavigate`, `hamur:navigate` and `hamur:afternavigate` events; `from` and `to` are `fullPath`s. */
export interface HamurNavigationDetail {
  type: NavigationType
  from: string | null
  to: string | null
  delta?: number
  /** Config `appId` of the app that navigated, so a page holding several apps tells their events apart. */
  appId: string
}

declare global {
  interface DocumentEventMap {
    "hamur:beforenavigate": CustomEvent<HamurNavigationDetail>
    "hamur:navigate": CustomEvent<HamurNavigationDetail>
    "hamur:afternavigate": CustomEvent<HamurNavigationDetail>
  }
}

export type BeforeNavigateHook = (navigation: Navigation) => void
export type NavigateHook = (navigation: Navigation) => void | Promise<void>
export type AfterNavigateHook = (navigation: Navigation) => void

export type NavigationHookKind = "before" | "navigate" | "after"

type HookOf<K extends NavigationHookKind> = K extends "before"
  ? BeforeNavigateHook
  : K extends "navigate"
    ? NavigateHook
    : AfterNavigateHook

/** What a blocker is asked; `to` is `null` for `leave` and a target that is not a page. */
export interface BlockerArgs {
  from: ResolvedRoute
  to: ResolvedRoute | null
  type: NavigationType
}

/** `true` blocks the navigation; a promise is awaited (a confirm UI). */
export type NavigationBlocker = (args: BlockerArgs) => boolean | Promise<boolean>

/** `onBeforeRouteLeave` or `onBeforeRouteUpdate`. */
export type RouteGuardKind = "leave" | "update"

export interface NavigationHookTarget {
  onBeforeNavigate(fn: BeforeNavigateHook): () => void
  onNavigate(fn: NavigateHook): () => void
  onAfterNavigate(fn: AfterNavigateHook): () => void
  /** Keeps the scroll position of the navigation that runs; false when none runs. */
  disableScrollHandling?(): boolean
  readonly currentRoute?: ResolvedRoute
  block?(fn: NavigationBlocker): () => void
  /** During `beforeunload`: the unload is one the navigator let go, or a form submission's. */
  unloadLetGo?(): boolean
  routeGuard?(kind: RouteGuardKind, entry: string | undefined, fn: NavigationGuard): () => void
}

let current: NavigationHookTarget | undefined

/** Set by the navigator the page runs on; `undefined` on the server. */
export function setNavigationHookTarget(target: NavigationHookTarget | undefined): void {
  current = target
}

export function navigationHookTarget(): NavigationHookTarget | undefined {
  return current
}

const noop = () => {}

/**
 * Keeps the scroll position of the client navigation that runs (call it in `onNavigate`, `onAfterNavigate` or
 * the new page's setup). At any other time it does nothing; in the browser dev logs that.
 */
export function disableScrollHandling(): void {
  if (!current?.disableScrollHandling || current.disableScrollHandling()) return
  if ((import.meta as { dev?: boolean }).dev) logClient("warn", `[hamur] ${diagnostic(HAMUR_W3012, {})}`)
}

/** Registers `fn` on the page's navigator and returns its remover; on the server it does nothing. Adapters call it from their `onBeforeNavigate`, `onNavigate` and `onAfterNavigate`. */
export function navigationHook<K extends NavigationHookKind>(kind: K, fn: HookOf<K>): () => void {
  if (!current) return noop
  if (kind === "before") return current.onBeforeNavigate(fn as BeforeNavigateHook)
  if (kind === "navigate") return current.onNavigate(fn as NavigateHook)
  return current.onAfterNavigate(fn as AfterNavigateHook)
}

/** Registers `fn` as a blocker on the page's navigator and returns its remover; on the server it does nothing. */
export function navigationBlocker(fn: NavigationBlocker): () => void {
  return current?.block?.(fn) ?? noop
}

/**
 * Registers `fn` as the leave or update guard of the tree entry `entry` (the route record name of the
 * component that registers it) and returns its remover; with no entry, the leaf page on screen when it registers. On the
 * server it does nothing.
 */
export function routeGuard(kind: RouteGuardKind, entry: string | undefined, fn: NavigationGuard): () => void {
  return current?.routeGuard?.(kind, entry, fn) ?? noop
}

const blockedCompletions = new WeakMap<BlockerArgs, Promise<void>>()

export function setBlockedNavigation(args: BlockerArgs, complete: Promise<void>): void {
  blockedCompletions.set(args, complete)
}

/** The `complete` of the navigation a blocker was asked about. */
export function blockedNavigation(args: BlockerArgs): Promise<void> | undefined {
  return blockedCompletions.get(args)
}

/** What a committed client navigation took, for the `navigation` client report. */
export interface NavigationTiming {
  /** Pathnames, without query or hash. */
  from: string
  to: string
  duration: number
  dataMs: number
  chunkMs: number
  renderMs: number
}

const timings = new WeakMap<ResolvedRoute, NavigationTiming>()

export function setNavigationTiming(route: ResolvedRoute, timing: NavigationTiming): void {
  timings.set(route, timing)
}

/** The timing of the client navigation that rendered `route`; `undefined` for the first page and for an update without a navigation. */
export function navigationTiming(route: ResolvedRoute): NavigationTiming | undefined {
  return timings.get(route)
}
