import { getClientApp } from "./client-app.ts"
import { logClient } from "./client-log.ts"
import { dropCachedData } from "./data.ts"
import { appTarget, assertLinkProtocol, externalTargetError, isExternal, rewriteTarget } from "../shared/url.ts"
import { createError, type HamurError } from "./error.ts"
import {
  isQueryLocation,
  locationHref,
  pageTarget,
  withBase,
  type CheckedTarget,
  type QueryLocation,
  type RouteLocation,
} from "./location.ts"
import type { NavigateOptions, Navigator } from "./navigator/index.ts"
import type { NavigationFailure } from "./router-api.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W3013 } from "../shared/diagnostics/client/HAMUR_W3013.ts"
import { appGlobal } from "../shared/app-id.ts"
import { getFunctionPage } from "./function-page.ts"
import { islandSwap } from "./island-page.ts"
import { islandPageHref, type IslandHref } from "./island-target.ts"

const BRAND = Symbol.for("hamur.redirect")
const APP_PATH = Symbol.for("hamur.redirect.appPath")

export interface HamurRedirect {
  /** The target; `""` while `location` is set, until `resolveRedirect` fills it in. */
  readonly to: string
  /** A location that `resolveRedirect` turns into `to`, where the routes, the base and the URL being answered are known. */
  readonly location?: RouteLocation
  readonly status: number
  readonly external: boolean
  /** The browser loads `to` as a document (`location.assign`), so the answer's cookies are kept and the server renders it. */
  readonly document?: true
  /** The browser replaces the history entry: `location.replace` with `document`, `history.replaceState` without. */
  readonly replace?: true
  readonly [BRAND]: true
  /** `to` is an app path that `resolveRedirect` puts under the base. */
  readonly [APP_PATH]?: true
}

/** The two fields of a redirect that the data and action answers carry to the browser. */
export type RedirectFlags = Pick<HamurRedirect, "document" | "replace">

export const redirectFlags = ({ document, replace }: RedirectFlags): RedirectFlags => ({
  ...(document ? { document } : {}),
  ...(replace ? { replace } : {}),
})

/** What a server function's answer carries: the flags, and `external` for a target the handler lets leave the origin. */
export type AnswerFlags = RedirectFlags & { external?: boolean }

export const answerFlags = ({ external, ...flags }: AnswerFlags): AnswerFlags => ({
  ...redirectFlags(flags),
  ...(external ? { external } : {}),
})

interface RedirectOptions {
  status?: number
  external?: boolean
  document?: true
  replace?: true
}

/** `to` is checked against the route table; an external target type-checks only with `{ external: true }`, and only as an `http(s)://` URL. */
export function redirect<T extends string = string, E extends boolean = false>(
  to: CheckedTarget<T, E, true> | RouteLocation,
  options?: number | (Omit<RedirectOptions, "external"> & { external?: E }),
): HamurRedirect
export function redirect(to: string | RouteLocation, options: number | RedirectOptions = 302): HamurRedirect {
  const {
    status = 302,
    external = false,
    document,
    replace,
  } = typeof options === "number" ? { status: options } : options
  const flags = redirectFlags({ document, replace })
  if (typeof to !== "string") return { to: "", location: to, status, external: false, ...flags, [BRAND]: true }
  return {
    to: appTarget(to, external),
    status,
    external,
    ...flags,
    [BRAND]: true,
    ...(external ? {} : { [APP_PATH]: true as const }),
  }
}

export function permanentRedirect<T extends string = string, E extends boolean = false>(
  to: CheckedTarget<T, E, true> | RouteLocation,
  options?: Omit<RedirectOptions, "status" | "external"> & { external?: E },
): HamurRedirect
export function permanentRedirect(
  to: string | RouteLocation,
  options: Omit<RedirectOptions, "status"> = {},
): HamurRedirect {
  return redirect(to, { ...options, status: 308 })
}

/** A redirect to an href that already carries the base, as a server answer gives it. */
export function hrefRedirect(to: string, flags: AnswerFlags = {}): HamurRedirect {
  return { to, status: 302, external: false, ...answerFlags(flags), [BRAND]: true }
}

/** `to` on the page at `shown`, the URL being answered as the browser shows it, when it is a query alone; any other target as it is. */
export function onPage(to: string, shown: URL | undefined): string {
  return shown && to.startsWith("?") ? `${pageTarget(shown.pathname, "")}${to.replace(/^\?(?=#|$)/, "")}` : to
}

/**
 * Gives a redirect its `to` under `baseURL`: a location's URL, or `withBase` of an app path,
 * which leaves a target that does not start with a single `/` alone. A `{ query }` location is put on `shown`; without it the target
 * stays the query alone, for the browser to resolve. The result carries no app path, so a second call returns it
 * as it is. An unknown name or a missing param throws.
 */
export function resolveRedirect<T extends HamurRedirect>(
  redirect: T,
  routes: Parameters<typeof locationHref>[0],
  baseURL: string,
  shown?: URL,
): T {
  if (redirect.location)
    return { ...redirect, to: onPage(appTarget(locationHref(routes, redirect.location, baseURL), false), shown) }
  if (!redirect[APP_PATH]) return { ...redirect, to: onPage(redirect.to, shown) }
  const { [APP_PATH]: _, ...rest } = redirect
  return { ...rest, to: withBase(redirect.to, baseURL) } as T
}

export function isRedirect(value: unknown): value is HamurRedirect {
  return typeof value === "object" && value !== null && (value as { [BRAND]?: boolean })[BRAND] === true
}

const REWRITE = Symbol.for("hamur.rewrite")

/** Another app path rendered while the URL stays. */
export interface HamurRewrite {
  /** The app path with its query; `""` while `location` is set, until `rewriteAppPath` resolves it. */
  readonly to: string
  readonly location?: RouteLocation
  /** The document's status on the server; the browser ignores it. */
  readonly status?: number
  readonly [REWRITE]: true
}

/** Return or throw it from a route middleware, a request step or a function of `app/` that a read the page waits for calls; a handler that answers it fails. A string that is not an app path throws here. */
export function rewrite<T extends string = string>(
  to: CheckedTarget<T, false> | Exclude<RouteLocation, QueryLocation>,
  options?: { status?: number },
): HamurRewrite
export function rewrite(to: string | RouteLocation, { status }: { status?: number } = {}): HamurRewrite {
  const shown = status === undefined ? {} : { status }
  if (typeof to !== "string") return { to: "", location: to, ...shown, [REWRITE]: true }
  return { to: rewriteTarget(to), ...shown, [REWRITE]: true }
}

export function isRewrite(value: unknown): value is HamurRewrite {
  return typeof value === "object" && value !== null && (value as { [REWRITE]?: boolean })[REWRITE] === true
}

/** The app path with its query a rewrite renders, without a hash; a location is resolved against `routes`, and an unknown name or a missing param throws. */
export function rewriteAppPath(rewrite: HamurRewrite, routes: Parameters<typeof locationHref>[0]): string {
  const to = rewrite.location ? rewriteTarget(locationHref(routes, rewrite.location, "/")) : rewrite.to
  const hash = to.indexOf("#")
  return hash === -1 ? to : to.slice(0, hash)
}

/** A rewrite back to a path of `chain` or a sixth one; 508 on the server, 500 in the browser. */
export function rewriteLoopError(chain: readonly string[], status: number): HamurError {
  return createError({
    status,
    ...(status === 508 ? { statusText: "Loop Detected" } : {}),
    message: `Rewrite loop: ${chain.join(" → ")}`,
  })
}

/** At most this many rewrites answer one request or navigation. */
export const MAX_REWRITES = 5

/** The URL a redirect lands on, without the hash, to compare it with the one being loaded. */
export function redirectKey(to: string, base: string | URL): string {
  const url = new URL(to, base)
  return `${url.origin}${url.pathname}${url.search}`
}

/** At most this many redirects are followed by one navigation, the limit of browsers for a document. */
export const MAX_REDIRECTS = 20

/** The error of a redirect to `to` after `followed` others, when it leads back to `at`, the URL being loaded, or is one too many. */
export function redirectLoop(to: string, at: URL, followed: number): HamurError | undefined {
  if (redirectKey(to, at) === redirectKey(at.href, at)) return redirectLoopError(to)
  if (followed < MAX_REDIRECTS) return undefined
  return createError({
    status: 500,
    message: `Redirect loop: ${MAX_REDIRECTS} redirects in one navigation, the last one to "${to}"`,
  })
}

export function redirectLoopError(to: string): HamurError {
  return createError({ status: 500, message: `Redirect loop: "${to}" was reached twice in one navigation` })
}

/** Throws when a redirect leads back to the URL being answered. */
export function assertNotSelf<T extends { to: string }>(redirect: T, url: URL): T {
  if (redirectKey(redirect.to, url) === redirectKey(url.href, url)) throw redirectLoopError(redirect.to)
  return redirect
}

/** Throws a 500 that does not echo the target when a redirect without `external` leaves `origin`. */
export function assertSameOrigin<T extends HamurRedirect>(redirect: T, origin: string): T {
  if (redirect.external || !isExternal(redirect.to, origin)) return redirect
  logClient("error", `Refused a redirect to another origin without { external: true }: ${JSON.stringify(redirect.to)}`)
  throw createError({ status: 500, message: "Redirect to another origin needs redirect(to, { external: true })" })
}

/** The URL a redirect of an app plugin or of the first route middleware loads instead of `url`, or the error that refuses it. */
export function startTarget(
  redirect: HamurRedirect,
  routes: Parameters<typeof locationHref>[0],
  baseURL: string,
  url: URL,
  shown = url,
): string {
  return assertNotSelf(assertSameOrigin(resolveRedirect(redirect, routes, baseURL, shown), url.href), url).to
}

export interface NavigateToOptions {
  /** Replace the history entry instead of pushing one. Client only. */
  replace?: boolean
  /** Allow a target on another origin. */
  external?: boolean
  /** Load the target as a document (`location.assign`) instead of navigating inside the app. Client only. */
  document?: true
  /** `false` asks no navigation blocker. Client only. */
  block?: boolean
  /** Status of the redirect thrown on the server or in a route middleware. Default 302. */
  redirectCode?: number
  /** In the browser, `window.open` the target instead of navigating; ignored on the server. */
  open?: { target: string; windowFeatures?: Record<string, string | number | boolean> }
  /** A serializable object kept in the history entry, read as `useRoute().state`, as `navigate(to, { state })` takes it. Client only: a redirect on the server carries none. */
  state?: NavigateOptions["state"]
}

/** What `navigateTo` navigates with on the client: the navigator, `ClientContext.href` and the page origin or URL. */
export interface NavigateTarget {
  navigator: Pick<Navigator, "navigate" | "replace"> & Partial<Pick<Navigator, "refresh">>
  href(to: string | RouteLocation): string
  origin: string
}

let navigateTarget: NavigateTarget | undefined
let pageCalls = 0
const middlewareRuns = new Set<{ event: Event | undefined }>()

/** A browser event dispatched while middleware is suspended has its own navigation. */
export function inMiddlewareRun(): boolean {
  if (!middlewareRuns.size) return false
  const event = globalThis.event
  if (!event) return true
  for (const run of middlewareRuns) if (run.event === event) return true
  return false
}

/** Set by the client entry before a navigator is used; `undefined` where nothing navigates (the server). */
export function setNavigateTarget(target: NavigateTarget | undefined): void {
  navigateTarget = target
}

export function clearNavigateTarget(navigator: Navigator): void {
  if (navigateTarget?.navigator === navigator) navigateTarget = undefined
}

/** The start trigger's `__<appId>_start()` of a resumed document while no navigator exists. */
function triggeredStart(): Promise<void> | undefined {
  if (navigateTarget || inMiddlewareRun()) return undefined
  const start = (globalThis as Record<string, unknown>)[appGlobal("_start")]
  return typeof start === "function" ? (start as () => Promise<void>)() : undefined
}

/** `next` once the start made a navigator; a start that made none leaves the navigation undone. */
function afterStart(next: () => Promise<NavigationFailure | undefined>): Promise<NavigationFailure | undefined> {
  return navigateTarget ? next() : Promise.resolve(undefined)
}

/** A navigation of an island page: a swap once the swap module runs and takes the URL, else a document load. */
const islandNavigate =
  (replace: boolean) =>
  (to: string | RouteLocation, { external = false, document }: NavigateOptions = {}) => {
    const target = typeof to === "string" ? to : onPage(locationHref([], to), new URL(location.href))
    const url = new URL(appTarget(target, external), location.href)
    const swapped = document ? undefined : islandSwap?.(url, replace)
    if (swapped) return swapped
    if (replace) location.replace(url.href)
    else location.assign(url.href)
    return Promise.resolve(undefined)
  }

const islandTarget = (href: IslandHref): NavigateTarget => ({
  navigator: { navigate: islandNavigate(false), replace: islandNavigate(true) },
  href: (to) => href(typeof to === "string" ? to : locationHref([], to)),
  origin: location.href,
})

/** Makes the islands' app of an island page, outside a route middleware; `startIslands` sets it. */
const islandApp = () =>
  inMiddlewareRun()
    ? undefined
    : ((globalThis as Record<string, unknown>)[appGlobal("_islands")] as (() => unknown) | undefined)

/** Runs one route middleware step: `navigateTo` called while it runs throws a redirect, which the middleware runner returns. */
export async function inMiddleware<T>(run: () => Promise<T>): Promise<T> {
  const step = { event: globalThis.event }
  middlewareRuns.add(step)
  try {
    return await run()
  } finally {
    middlewareRuns.delete(step)
  }
}

/** Runs the start of a data call a page made (`useAsyncData`): a stub called inside it replaces the page when the server answers a redirect, as the page itself redirected. */
export function asPageCall<T>(start: () => T): T {
  pageCalls++
  try {
    return start()
  } finally {
    pageCalls--
  }
}

export const madeByPage = (): boolean => pageCalls > 0

/** `window.open(href, target, features)`, each feature `key=value` joined with `,`, `true` as `yes` and `false` as `no`; `noopener` and `noreferrer` unless the features name one of them. */
function openWindow(
  to: string | RouteLocation,
  { target, windowFeatures = {} }: NonNullable<NavigateToOptions["open"]>,
  external: boolean,
  { href, origin }: NavigateTarget,
): Promise<undefined> {
  if (typeof to === "string") assertLinkProtocol(to)
  const url = href(to)
  if (!external && isExternal(appTarget(url, false), origin)) throw externalTargetError(url)
  const own = Object.keys(windowFeatures).map((name) => name.toLowerCase())
  const safe = own.includes("noopener") || own.includes("noreferrer") ? [] : ["noopener=yes", "noreferrer=yes"]
  const features = [
    ...safe,
    ...Object.entries(windowFeatures).map(
      ([name, value]) => `${name}=${value === true ? "yes" : value === false ? "no" : value}`,
    ),
  ]
  globalThis.open(url, target, features.join(","))
  return Promise.resolve(undefined)
}

/**
 * Nuxt's `navigateTo`. On the client: `navigate` or, with `replace`, `replace`; on an island page a swap where the page
 * has `data-hamur-swap`, else a document load. During SSR or in a route middleware: throws the redirect a middleware
 * `redirect()` returns, status `redirectCode`. A target on another origin throws without `external: true`.
 */
export function navigateTo<T extends string = string, E extends boolean = false>(
  to: CheckedTarget<T, E> | RouteLocation,
  options?: Omit<NavigateToOptions, "external"> & { external?: E },
): Promise<NavigationFailure | undefined>
export function navigateTo(
  to: string | RouteLocation,
  options: NavigateToOptions = {},
): Promise<NavigationFailure | undefined> {
  const { replace = false, external = false, document, redirectCode = 302, open, block, state } = options
  const current = navigateTarget ?? (islandPageHref && islandTarget(islandPageHref))
  // A page whose islands read no app has not loaded it.
  const makeApp = current ? undefined : islandApp()
  if (makeApp) return Promise.resolve(makeApp()).then(() => navigateTo(to, options))
  if (open && current) return openWindow(to, open, external, current)
  if (open && (import.meta as { dev?: boolean }).dev) logClient("warn", `[hamur] ${diagnostic(HAMUR_W3013, {})}`)
  const starting = triggeredStart()
  if (starting) return starting.then(() => afterStart(() => navigateTo(to, options)))
  if (!current) throw redirect(to, { status: redirectCode, external })
  if (inMiddlewareRun())
    throw redirect(to, { status: redirectCode, external, document, ...(replace ? { replace: true } : {}) })
  const { navigator, href, origin } = current
  if (typeof to === "string") assertLinkProtocol(to)
  const target = isQueryLocation(to) ? to : href(to)
  if (typeof target === "string" && !external && isExternal(appTarget(target, false), origin))
    throw externalTargetError(target)
  const flags = {
    external,
    ...(document ? { document } : {}),
    ...(block === undefined ? {} : { block }),
    ...(state === undefined ? {} : { state }),
  }
  return replace ? navigator.replace(target, flags) : navigator.navigate(target, flags)
}

/**
 * `router.refresh(key)` for code outside a component (a module's client plugin): refreshes the
 * async-data entries of `key`; without `key` it is `router.refresh()`.
 * Before the page is on screen, it drops the values asked for so far when it has no `key`. Does nothing on the server.
 */
export function refreshData(key?: string | readonly string[]): Promise<void> {
  const navigator = navigateTarget?.navigator
  if (!navigator?.refresh) {
    if (key === undefined && getClientApp()) dropCachedData()
    return Promise.resolve()
  }
  return key === undefined ? navigator.refresh() : navigator.refresh(key)
}

interface HrefOptions extends Pick<NavigateOptions, "replace" | "scroll" | "keepFocus" | "viewTransition"> {
  external?: boolean
  document?: true
  /** The answer's call may have written, so the target loads fresh and no blocker is asked. */
  written?: boolean
}

/** Follows the redirect of a server answer, whose `to` already carries the base: as `navigateTo`, without adding the base again. */
export function navigateToHref(to: string, options: HrefOptions = {}): Promise<unknown> {
  const { replace = false, external = false, document, written, ...how } = options
  const starting = triggeredStart()
  if (starting) return starting.then(() => (navigateTarget ? navigateToHref(to, options) : undefined))
  if (!navigateTarget) throw hrefRedirect(to, { document, ...(replace ? { replace: true } : {}) })
  const { navigator, origin } = navigateTarget
  if (!external && isExternal(appTarget(to, false), origin)) throw externalTargetError(to)
  const flags = { ...how, external, ...(document ? { document } : {}) }
  const open = written ? getFunctionPage()?.openRedirect : undefined
  if (open) return open(to, { ...flags, replace })
  return replace ? navigator.replace(to, flags) : navigator.navigate(to, flags)
}

/**
 * `navigateToHref` for the redirect of a server function's answer. On an island page, outside a route middleware, it loads the
 * target as a document, under the origin rule of a navigation.
 */
export function followHref(to: string, options: HrefOptions = {}): Promise<unknown> {
  if (navigateTarget || !islandApp()) return navigateToHref(to, options)
  const { replace = false, external = false } = options
  if (!external && isExternal(appTarget(to, false), location.href)) throw externalTargetError(to)
  if (replace) location.replace(to)
  else location.assign(to)
  return Promise.resolve()
}
