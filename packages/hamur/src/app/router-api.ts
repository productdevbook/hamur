import type { ResolvedRoute } from "../adapter/types.ts"
import type { RouterApi, SearchUpdate } from "../adapter/api.ts"
import type { HamurError } from "./error.ts"
import type { NavigateOptions, Navigator } from "./navigator/index.ts"
import type { PrefetchOptions } from "./prefetch.ts"
import {
  isQueryLocation,
  locationHref,
  routesOfHref,
  withBase,
  type NamedRoute,
  type QueryLocation,
  type RouteLocation,
} from "./location.ts"
import { queryTarget, retainTarget } from "./search-query.ts"
import { islandNavigateError } from "./island-target.ts"
import { createRouteTable, queryOf, type LazyRoute } from "./routes.ts"
import { MalformedPathError } from "../router/index.ts"
import { assertLinkProtocol, rejectBlockedTarget, stripBase } from "../shared/url.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3059 } from "../shared/diagnostics/client/HAMUR_E3059.ts"

/** What `resolve(to)` returns: `href` carries `app.baseURL`, `path` does not. */
export interface ResolvedLocation {
  href: string
  path: string
  name?: string
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  hash: string
}

export type NavigationGuardResult = void | boolean | string | RouteLocation

/** `false` cancels, a string or a `RouteLocation` redirects, anything else lets the navigation go on. */
export type NavigationGuard = (
  to: ResolvedRoute,
  from: ResolvedRoute,
) => NavigationGuardResult | Promise<NavigationGuardResult>

export interface NavigationFailure {
  type: "cancelled" | "superseded"
}

export type AfterEachHook = (to: ResolvedRoute, from: ResolvedRoute, failure?: NavigationFailure) => void

export type RouterErrorHandler = (error: HamurError, to: ResolvedRoute | undefined) => void

export interface RouteListEntry {
  name: string
  path: string
}

/** `resolve`, `getRoutes` and `hasRoute` over one route table; `to` of `resolve` is an href (base included) or a location. */
export interface RouteLookup {
  resolve(to: string | RouteLocation, current: string): ResolvedLocation
  getRoutes(): RouteListEntry[]
  hasRoute(name: string): boolean
}

function flatten(routes: NamedRoute[], into: RouteListEntry[] = []): RouteListEntry[] {
  for (const route of routes) {
    into.push({ name: route.name, path: route.path })
    flatten(route.children, into)
  }
  return into
}

interface LocationMatch {
  path: string
  params: Record<string, string | string[]>
  chain: { name: string }[]
}

export function createRouteLookup(
  routes: NamedRoute[],
  baseURL: string,
  match?: (pathname: string) => LocationMatch | undefined,
): RouteLookup {
  let table: ReturnType<typeof createRouteTable> | undefined
  const find =
    match ??
    ((pathname: string) => {
      table ??= createRouteTable(routes as LazyRoute[], baseURL)
      try {
        return table.match(pathname)
      } catch (error) {
        if (error instanceof MalformedPathError) return undefined
        throw error
      }
    })
  let list: RouteListEntry[] | undefined
  const entries = () => (list ??= flatten(routes))
  return {
    resolve(to, current) {
      const url = new URL(typeof to === "string" ? to : locationHref(routes, to, baseURL), current)
      return locationOf(
        url,
        new URL(current).origin,
        baseURL,
        url.origin === new URL(current).origin ? find(url.pathname) : undefined,
      )
    },
    getRoutes: () => entries().map((entry) => ({ ...entry })),
    hasRoute: (name) => entries().some((entry) => entry.name === name),
  }
}

function locationOf(url: URL, origin: string, baseURL: string, match: LocationMatch | undefined): ResolvedLocation {
  const local = url.origin === origin
  return {
    href: local ? `${url.pathname}${url.search}${url.hash}` : url.href,
    path: match?.path ?? (local ? (stripBase(url.pathname, baseURL) ?? url.pathname) : url.pathname),
    ...(match ? { name: match.chain.at(-1)!.name } : {}),
    params: match?.params ?? {},
    query: queryOf(url.searchParams),
    hash: url.hash,
  }
}

function paramStrings(params: unknown): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (const [name, value] of Object.entries((params ?? {}) as Record<string, unknown>)) {
    if (value !== undefined) out[name] = Array.isArray(value) ? value.map(String) : String(value)
  }
  return out
}

/** What an adapter's `useRouter()` is built from: the client navigator, or on the server the render's `href`, `route` and `url`. */
export interface RouterSource {
  navigator?: unknown
  baseURL?: string
  href?: (to: string | RouteLocation) => string
  route?: ResolvedRoute
  url?: URL
  /** The error the browser-only calls throw on the server; `<name>() is only available in the browser` by default. */
  unavailable?: (name: string) => Error
}

const isUpdate = (to: unknown): to is SearchUpdate | QueryLocation =>
  isQueryLocation(to) ||
  (typeof to === "object" && to !== null && !("name" in to) && typeof (to as { query?: unknown }).query === "function")

type NavigatorLike = Partial<Omit<RouterApi, "revalidation" | "currentRoute">> & {
  searchQueryAsync?(next: Record<string, unknown>): Promise<string>
  navigationId?(): number
} & {
  get?(): { revalidation?: "idle" | "loading" }
  peek?(): { revalidation?: "idle" | "loading" }
  readonly currentRoute?: ResolvedRoute
}

const routers = new WeakMap<object, RouterApi>()

/** The router an adapter's context holds: an island's root gives what makes it, which its first reader turns into the router of every other. */
export function routerFrom(held: RouterApi | RouterSource): RouterApi {
  if (!("baseURL" in held)) return held as RouterApi
  let router = routers.get(held)
  if (!router) routers.set(held, (router = createRouterApi(held)))
  return router
}

type Go = (to: string | RouteLocation, options?: NavigateOptions) => Promise<NavigationFailure | undefined>

const SERVER_ORIGIN = "http://localhost"
const noop = () => {}
/** A search update that a later one or another navigation overtook before it started. */
const SUPERSEDED: NavigationFailure = { type: "superseded" }

/**
 * The `RouterApi` every adapter's `useRouter()` returns: app paths get `app.baseURL` before they reach the
 * navigator, and a guard's string answer is an app path too. On the server `resolve`, `getRoutes`, `hasRoute` and
 * `currentRoute` read the render's route table; the guard registrations do nothing.
 */
export function createRouterApi({ navigator, baseURL = "/", href, route, url, unavailable }: RouterSource): RouterApi {
  const source = (navigator ?? {}) as NavigatorLike
  const at = (to: string | RouteLocation) => (typeof to === "string" ? withBase(to, baseURL) : to)
  const browserOnly = (name: string) => () => {
    throw name === "navigate" && islandNavigateError
      ? new Error(islandNavigateError)
      : unavailable
        ? unavailable(name)
        : new Error(`${name}() is only available in the browser`)
  }
  const call = <K extends keyof NavigatorLike>(name: K) =>
    typeof source[name] === "function" ? (source[name] as (...args: never[]) => unknown).bind(source) : undefined
  const navigate = (call("navigate") as Go | undefined) ?? (browserOnly("navigate") as Go)
  const replace = call("replace") as Go | undefined
  const sourceResolve = call("resolve") as RouterApi["resolve"] | undefined
  const sourceBeforeEach = call("beforeEach") as RouterApi["beforeEach"] | undefined
  let lookup: RouteLookup | undefined
  const serverLookup = () => {
    const routes = routesOfHref(href)
    return routes ? (lookup ??= createRouteLookup(routes, baseURL)) : undefined
  }
  const serverResolve = (to: string | RouteLocation): ResolvedLocation => {
    const current = new URL(
      url ? `${url.pathname}${url.search}` : withBase(route?.fullPath ?? "/", baseURL),
      url?.origin ?? SERVER_ORIGIN,
    ).href
    const table = serverLookup()
    if (table) return table.resolve(to, current)
    const target = new URL(
      typeof to === "string" ? to : (href ?? ((named: RouteLocation) => locationHref([], named, baseURL)))(to),
      current,
    )
    const resolved = locationOf(target, new URL(current).origin, baseURL, undefined)
    return typeof to === "string" || to.name === undefined
      ? resolved
      : { ...resolved, name: to.name, params: paramStrings(to.params) }
  }
  let pending: Record<string, unknown> | undefined
  let writes = 0
  /** The path and query an updater or a `{ query }` location leads to; updaters chain on the search last requested, and a write another one or another navigation overtook while its trim ran resolves to `undefined`. */
  const target = async (to: string | RouteLocation | SearchUpdate): Promise<string | RouteLocation | undefined> => {
    if (!isUpdate(to)) return to
    const current = source.currentRoute ?? route
    if (!current) throw new DiagnosticError(HAMUR_E3059, {})
    const mine = ++writes
    const started = source.navigationId?.()
    const requested: Record<string, unknown> =
      typeof to.query === "function" ? to.query((pending ?? current.search) as never) : to.query
    pending = requested
    const resolved = await queryTarget(
      current,
      requested,
      to.hash,
      source.searchQueryAsync && ((next) => source.searchQueryAsync!(next)),
    )
    if (mine !== writes || (started !== undefined && source.navigationId?.() !== started)) {
      if (mine === writes) pending = undefined
      return undefined
    }
    return resolved
  }
  const settled = () => {
    const mine = writes
    return () => {
      if (mine === writes) pending = undefined
    }
  }
  const retained = (to: string | RouteLocation) => at(retainTarget(to, source.currentRoute ?? route))
  const masked = <T extends NavigateOptions>(options: T | undefined): T | undefined =>
    options?.mask === undefined ? options : { ...options, mask: withBase(options.mask, baseURL) }
  const push = (to: string | RouteLocation | SearchUpdate, given?: NavigateOptions) => {
    const options = masked(given)
    return (
      rejectBlockedTarget(to) ??
      (isUpdate(to)
        ? target(to)
            .then((resolved) => (resolved === undefined ? SUPERSEDED : navigate(at(resolved), options)))
            .finally(settled())
        : navigate(retained(to as string | RouteLocation), options))
    )
  }
  return {
    navigate: push,
    push,
    replace: (to: string | RouteLocation | SearchUpdate, given?: Omit<NavigateOptions, "replace">) => {
      const options = masked(given)
      return (
        rejectBlockedTarget(to) ??
        (isUpdate(to)
          ? target(to)
              .then((resolved) =>
                resolved === undefined
                  ? SUPERSEDED
                  : replace
                    ? replace(at(resolved), options)
                    : navigate(at(resolved), { ...options, replace: true }),
              )
              .finally(settled())
          : replace
            ? replace(retained(to as string | RouteLocation), options)
            : navigate(retained(to as string | RouteLocation), { ...options, replace: true }))
      )
    },
    back: (call("back") as RouterApi["back"] | undefined) ?? browserOnly("back"),
    forward: (call("forward") as RouterApi["forward"] | undefined) ?? browserOnly("forward"),
    go: (call("go") as RouterApi["go"] | undefined) ?? noop,
    prefetch: (to: string | RouteLocation, options?: PrefetchOptions) =>
      (call("prefetch") as Navigator["prefetch"] | undefined)?.(at(to), options) ??
      Promise.resolve({ type: "skipped" as const }),
    refresh: (...args: unknown[]) =>
      (call("refresh") as ((...args: unknown[]) => Promise<void>) | undefined)?.(...args) ?? Promise.resolve(),
    resolve: (to) => (sourceResolve ? sourceResolve(at(to)) : serverResolve(at(to))),
    beforeEach: (guard) => sourceBeforeEach?.(guard) ?? noop,
    afterEach: (hook) => (call("afterEach") as RouterApi["afterEach"] | undefined)?.(hook) ?? noop,
    onError: (handler) => (call("onError") as RouterApi["onError"] | undefined)?.(handler) ?? noop,
    isReady: () => (call("isReady") as RouterApi["isReady"] | undefined)?.() ?? Promise.resolve(),
    getRoutes: () => (call("getRoutes") as RouterApi["getRoutes"] | undefined)?.() ?? serverLookup()?.getRoutes() ?? [],
    hasRoute: (name) =>
      (call("hasRoute") as RouterApi["hasRoute"] | undefined)?.(name) ?? serverLookup()?.hasRoute(name) ?? false,
    canGoBack: () => (call("canGoBack") as RouterApi["canGoBack"] | undefined)?.() ?? false,
    pushState: (to, state) => (
      assertLinkProtocol(to),
      ((call("pushState") as RouterApi["pushState"] | undefined) ?? browserOnly("pushState"))(
        to === "" ? "" : withBase(to, baseURL),
        state,
      )
    ),
    replaceState: (to, state) => (
      assertLinkProtocol(to),
      ((call("replaceState") as RouterApi["replaceState"] | undefined) ?? browserOnly("replaceState"))(
        to === "" ? "" : withBase(to, baseURL),
        state,
      )
    ),
    get currentRoute() {
      return (source.currentRoute ?? route)!
    },
    get revalidation() {
      return (source.peek?.() ?? source.get?.())?.revalidation ?? "idle"
    },
  }
}
