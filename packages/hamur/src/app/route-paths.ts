import { createRouter, expandOptional, MalformedPathError, type Router } from "../router/index.ts"
import { stripBase } from "../shared/url.ts"
import { inMatcherOrder, matchersOf, matching, strictMismatch } from "./params.ts"
import { routeBase, setRouteBase } from "./page-base.ts"
import { locationHref, type NamedRoute, type RouteLocation, type HamurRoutes } from "./location.ts"

/** A record of `#hamur/route-paths`: every route's name and pattern, no page import. */
export interface RoutePath {
  name: string
  path: string
  aliases?: readonly string[]
  /** Param name → matcher name. */
  matchers?: Record<string, string>
  /** A child that ends in an optional param answers the path. */
  optionalChild?: true
}

type Names = keyof HamurRoutes extends never ? string : keyof HamurRoutes & string
type Params<N> = N extends keyof HamurRoutes ? HamurRoutes[N] : Record<string, string | string[]>

export interface ResolveRouteOptions {
  query?: Record<string, unknown>
  hash?: string
}

type ResolveArgs<N> =
  {} extends Params<N>
    ? [params?: Params<N>, options?: ResolveRouteOptions]
    : [params: Params<N>, options?: ResolveRouteOptions]

export interface MatchedRoute {
  name: string
  params: Record<string, string | string[]>
}

const trimSlash = (path: string) => path.replace(/(.)\/$/, "$1")

let paths: Array<RoutePath & { children: [] }> = []
let router: Router<string> | undefined
let options = matching

/** Called by `#hamur/route-paths` with the build's routes; the base comes from `setRouteBase`. */
export function setRoutePaths(list: RoutePath[], baseURL = routeBase): void {
  paths = list.map((route) => ({
    name: route.name,
    path: route.path,
    aliases: route.aliases,
    ...(route.matchers ? { matchers: route.matchers } : {}),
    ...(route.optionalChild ? { optionalChild: true as const } : {}),
    children: [],
  }))
  setRouteBase(baseURL)
  router = undefined
}

/** Every route's name and pattern, which named locations resolve against while their records are not in the client. */
export function routePathList(): NamedRoute[] {
  return paths
}

/** A parent whose index child has its path is matched only through that child, which follows it in the list; one with `optionalChild` through that child. */
function matchable(): Router<string> {
  if (router && options === matching) return router
  options = matching
  const byPath = new Map<string, string>()
  for (const route of paths) byPath.set(trimSlash(route.path), route.name)
  router = createRouter<string>({ caseSensitive: options.caseSensitive })
  for (const route of inMatcherOrder(paths, (entry) => entry.matchers)) {
    if (byPath.get(trimSlash(route.path)) !== route.name) continue
    const patterns = route.optionalChild ? [] : [route.path]
    const matchers = matchersOf(route.matchers)
    for (const pattern of [...patterns, ...(route.aliases ?? [])])
      for (const path of expandOptional(pattern)) router.insert(path, route.name, { matchers })
  }
  return router
}

function queryOf(query: Record<string, unknown> | undefined): Record<string, string | string[]> | undefined {
  if (!query) return undefined
  const out: Record<string, string | string[]> = {}
  const text = (value: unknown) => (typeof value === "object" && value !== null ? JSON.stringify(value) : String(value))
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    out[key] = Array.isArray(value) ? value.map(text) : text(value)
  }
  return out
}

/** The href of a named route under `app.baseURL`, for a server route, a script or an email template; no app context needed. */
export function resolveRoute<N extends Names>(name: N, ...[params, options]: ResolveArgs<N>): string {
  const to = { name, params, query: queryOf(options?.query), hash: options?.hash } as RouteLocation
  return locationHref(paths, to, routeBase)
}

/** The page an href reaches, matched with the router of the server and the navigator; `undefined` outside `app.baseURL` or when no page matches. */
export function matchRoute(url: string | URL): MatchedRoute | undefined {
  let pathname: string
  try {
    pathname = (typeof url === "string" ? new URL(url, "http://localhost") : url).pathname
  } catch {
    return undefined
  }
  const path = stripBase(pathname, routeBase)
  return path === undefined ? undefined : matchRoutePath(path)
}

/** The page for a path already below the app base, including pages in unread manifests. */
export function matchRoutePath(path: string): MatchedRoute | undefined {
  if (strictMismatch(path, matching.strict)) return undefined
  try {
    const match = matchable().match(path)
    return match && { name: match.data, params: match.params }
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
}
