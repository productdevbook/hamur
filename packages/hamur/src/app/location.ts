import { fillMixed, parsePagePath } from "../router/pattern.ts"
import { blockedScheme, slashForm, stripBase } from "../shared/url.ts"
import { rerouteOrigin, rerouteOutput } from "../shared/reroute.ts"
import { logClient } from "./client-log.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3079 } from "../shared/diagnostics/client/HAMUR_E3079.ts"
import { HAMUR_E3040 } from "../shared/diagnostics/client/HAMUR_E3040.ts"
import { HAMUR_W3003 } from "../shared/diagnostics/client/HAMUR_W3003.ts"
import type { HamurSearchInput, HamurSearchKeys } from "./registry.ts"
import { customSearchCodec, searchCodecFor } from "./search-codec.ts"

/**
 * Route names and their params; `.hamur/types/routes.d.ts` (typegen) fills it in with
 * `declare module "hamur/app" { interface HamurRoutes { "blog-slug": { slug: string } } }`.
 */
export interface HamurRoutes {}

type Names = keyof HamurRoutes extends never ? string : keyof HamurRoutes & string
type Params<N> = N extends keyof HamurRoutes ? HamurRoutes[N] : Record<string, string | string[]>

type EntryQuery<N> = N extends keyof HamurSearchKeys
  ? { [K in HamurSearchKeys[N] & string]?: string | string[] }
  : unknown

type EntryParams<N extends string, Parent extends string> = ([Parent] extends [never]
  ? Params<N>
  : Omit<Params<N>, keyof Params<Parent>>) &
  EntryQuery<N>

/** An entry is its params and the query keys the page reads, or `{ params, cacheKey }` when the prerender store (`prerender.cache`) should key the path. */
type Entry<N extends string, Parent extends string> =
  EntryParams<N, Parent> | { params: EntryParams<N, Parent>; cacheKey?: string }

/**
 * The type of a function that lists the paths of the route `Name`; `.hamur/types/entries.ts` checks the sets of a page's
 * `entries` with it. A nested route names its parent route with `Parent`, and returns only the params its parent does not have.
 */
export type Entries<Name extends string = string, Parent extends string = never> = (ctx: {
  parent?: [Parent] extends [never] ? undefined : Params<Parent>
}) => Entry<Name, Parent>[] | Promise<Entry<Name, Parent>[]>

type SearchInput<N> = N extends keyof HamurSearchInput ? HamurSearchInput[N] : Record<string, unknown>

type NamedLocation = {
  [N in Names]: { name: N; path?: never; hash?: string } & ({} extends Params<N>
    ? { params?: Params<N> }
    : { params: Params<N> }) &
    ({} extends SearchInput<N> ? { query?: SearchInput<N> } : { query: SearchInput<N> })
}[Names]

interface PathLocation {
  path: Typed extends true ? PathPattern : string
  query?: Record<string, unknown>
  hash?: string
  name?: never
  params?: never
}

/** The page on screen, or the URL being answered, with this whole query. */
export interface QueryLocation {
  query: Record<string, unknown>
  hash?: string
  name?: never
  path?: never
  params?: never
}

/** A page by `name`, `params` and `query`, an app path without its query and hash, or the page on screen with another `query`; `name`, its `params` and `query`, and `path` are checked once typegen ran. */
export type RouteLocation = NamedLocation | PathLocation | QueryLocation

/**
 * The paths a same-origin target may take, as template literal types: each page by route name, and each `GET` server
 * route, `public/` file and `proxy` or `redirect` route-rule pattern by `"<list> <path>"` (the client path list).
 * `.hamur/types/routes.d.ts` fills it in unless `typescript.typedPaths` is `false`.
 */
export interface HamurRoutePaths {}

/** The schemes of `app.linkProtocols` as keys; `.hamur/types/routes.d.ts` writes them beside `HamurRoutePaths`. */
export interface HamurLinkProtocols {}

type Typed = [keyof HamurRoutePaths] extends [never] ? false : true
type PathPattern = HamurRoutePaths[keyof HamurRoutePaths]
type Scheme = [keyof HamurLinkProtocols] extends [never]
  ? "http" | "https" | "mailto" | "tel" | "sms"
  : keyof HamurLinkProtocols & string

/** An absolute path of this app, with a query or a hash; `string` until typegen wrote `HamurRoutePaths`. */
export type AppPath = Typed extends true
  ? PathPattern | `${PathPattern}?${string}` | `${PathPattern}#${string}`
  : string

/** A URL with a scheme `app.linkProtocols` lists. */
export type ExternalURL = `${Scheme}:${string}`

/** What `Link to` takes: `LinkTarget<"/blog/a">` is `"/blog/a"` when a `Link` takes that literal; `LinkTarget` alone is `string | RouteLocation`. */
export type LinkTarget<T extends string = string> = CheckedTarget<T> | RouteLocation

type PathPart<T extends string> = T extends `${infer A}?${string}`
  ? PathPart<A>
  : T extends `${infer A}#${string}`
    ? A
    : T
type TrimSlash<T extends string> = T extends `${infer A}/` ? (A extends "" ? T : A) : T
type Head<T extends string> = T extends `/${infer S}/${string}` ? S : T extends `/${infer S}` ? S : ""
type IsLiteral<S extends string> = {} extends Record<S, 1> ? false : true
// Keyed by first segment: a literal checked against every path pattern at once costs seconds per thousand calls.
type ByHead = {
  [
    K in keyof HamurRoutePaths as IsLiteral<Head<HamurRoutePaths[K] & string>> extends true
      ? Head<HamurRoutePaths[K] & string>
      : never
  ]: HamurRoutePaths[K]
}
type AnyHead = {
  [K in keyof HamurRoutePaths]: IsLiteral<Head<HamurRoutePaths[K] & string>> extends true ? never : HamurRoutePaths[K]
}[keyof HamurRoutePaths]
type Bucket<H extends string> = (H extends keyof ByHead ? ByHead[H] : never) | AnyHead
type Overlaps<T, Q> = Q extends unknown ? ([Q] extends [T] ? true : never) : never
type Matches<A extends string> =
  Head<A> extends infer H extends string
    ? IsLiteral<H> extends true
      ? A extends Bucket<H>
        ? true
        : [Overlaps<A, Bucket<H>>] extends [never]
          ? false
          : true
      : true
    : true

type Letter =
  | "a"
  | "b"
  | "c"
  | "d"
  | "e"
  | "f"
  | "g"
  | "h"
  | "i"
  | "j"
  | "k"
  | "l"
  | "m"
  | "n"
  | "o"
  | "p"
  | "q"
  | "r"
  | "s"
  | "t"
  | "u"
  | "v"
  | "w"
  | "x"
  | "y"
  | "z"
type SchemeChar = Letter | "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "+" | "." | "-"
type SchemeRest<S extends string> = S extends ""
  ? true
  : S extends `${infer C}${infer R}`
    ? Lowercase<C> extends SchemeChar
      ? SchemeRest<R>
      : false
    : false
/** The lower-cased scheme of `T` as the run time reads it (`SCHEME` in shared/url.ts), or `never`. */
type SchemeOf<T extends string> = T extends `${infer S}:${string}`
  ? S extends `${infer C}${infer R}`
    ? Lowercase<C> extends Letter
      ? SchemeRest<R> extends true
        ? Lowercase<S>
        : never
      : never
    : never
  : never
/** A leading `\` or a run of two or more `/` and `\`: another host to the run time (`appTarget`). */
type ProtocolRelative = `//${string}` | `\\${string}` | `/\\${string}`

/** A refused target is checked against a type that names the cause, so the error says it. */
type NeedsExternal<T extends string> = `${T} needs { external: true }`
type BlockedScheme<T extends string> = `${T} has a scheme app.linkProtocols does not list`
type HttpOnly<T extends string> = `${T} is not an http:// or https:// URL, the only external target redirect() takes`

type CheckedExternal<T extends string, External extends boolean, Http extends boolean> = External extends true
  ? Http extends true
    ? T extends `${"h" | "H"}${"t" | "T"}${"t" | "T"}${"p" | "P"}${"" | "s" | "S"}://${string}` | ProtocolRelative
      ? T
      : HttpOnly<T>
    : T
  : NeedsExternal<T>

/**
 * `T` when a target may be `T`: any string before typegen, a `string`, a relative path, a path with a `${string}` hole
 * or a `%` escape that some path can match, a path of `HamurRoutePaths` (one trailing slash, a query and a hash
 * allowed) and, unless `External` is `false`, a protocol-relative target or a URL whose scheme `app.linkProtocols`
 * lists (only `http(s)://` with `Http`). For anything else the path patterns or a type that names the cause, so the call
 * fails on its line. `navigate` and `redirect` pass `External` `false` without `{ external: true }`;
 * `redirect` passes `Http`.
 */
export type CheckedTarget<
  T extends string,
  External extends boolean = true,
  Http extends boolean = false,
> = Typed extends false
  ? T
  : string extends T
    ? T
    : T extends ProtocolRelative
      ? CheckedExternal<T, External, Http>
      : [SchemeOf<T>] extends [never]
        ? T extends `/${string}`
          ? T extends `${string}%${string}`
            ? T
            : Matches<TrimSlash<PathPart<T>>> extends true
              ? T
              : PathPattern
          : T
        : SchemeOf<T> extends Scheme
          ? CheckedExternal<T, External, Http>
          : BlockedScheme<T>

export interface NamedRoute {
  name: string
  path: string
  children: NamedRoute[]
}

function find(routes: NamedRoute[], name: string): NamedRoute | undefined {
  for (const route of routes) {
    if (route.name === name) return route
    const child = find(route.children, name)
    if (child) return child
  }
  return undefined
}

/** Whether `to` is a `{ query }` location, which needs the page it is for. */
export function isQueryLocation(to: unknown): to is QueryLocation {
  if (typeof to !== "object" || to === null) return false
  const { name, path, query } = to as Record<string, unknown>
  return name === undefined && path === undefined && typeof query === "object" && query !== null
}

function refusedLocation(to: RouteLocation): string | undefined {
  const { name, path } = to
  if (name !== undefined) return path === undefined ? undefined : "it has both a name and a path"
  if (path === undefined) return isQueryLocation(to) ? undefined : "it has no name, path or query"
  if (/[?#]/.test(path)) return 'its path holds a query or a hash; write them as "query" and "hash"'
  return path.startsWith("/") ? undefined : 'its path does not start with "/"'
}

const hashOf = (hash: string | undefined) => (hash ? (hash.startsWith("#") ? hash : `#${hash}`) : "")

/** The app path `path` with `query` and `hash`. The path `//host` is written `/.//host`, which the URL parser keeps on the origin. */
export function pageTarget(path: string, query: string, hash?: string): string {
  return `${path.startsWith("//") ? `/.${path}` : path}${query ? `?${query}` : ""}${hashOf(hash)}`
}

/** The app path of a target that needs no route table; a named route throws what `named` makes. */
export function pathTarget(to: string | RouteLocation, named: (name: string) => Error): string {
  if (typeof to === "string") return to
  if (to.name !== undefined) throw named(to.name)
  return locationHref([], to)
}

/**
 * Builds the URL of a location under `baseURL`; an unknown name or a missing required param throws. A `{ query }` location
 * has no path: it is the relative URL `?…`.
 */
export function locationHref(routes: NamedRoute[], to: RouteLocation, baseURL = "/"): string {
  const reason = refusedLocation(to)
  if (reason) throw new DiagnosticError(HAMUR_E3079, { to: JSON.stringify(to), reason })
  const query = searchCodecFor().stringify((to.query ?? {}) as Record<string, unknown>)
  const rest = `${query ? `?${query}` : ""}${hashOf(to.hash)}`
  if (to.name === undefined)
    return to.path === undefined ? `?${query}${hashOf(to.hash)}` : `${withBase(to.path, baseURL)}${rest}`
  const route = find(routes, to.name)
  if (!route) throw new DiagnosticError(HAMUR_E3040, { name: to.name })
  return namedPath(route, (to.params ?? {}) as PathParams, baseURL) + rest
}

type PathParams = Record<string, string | string[] | null | undefined>
type Pattern = Pick<NamedRoute, "name" | "path">
const patterns = new WeakMap<Pattern, { path: string; segments: ReturnType<typeof parsePagePath> }>()

// All links in a render check the same matches. Only the pattern is shared, never the filled params.
function segmentsOf(route: Pattern) {
  const { path } = route
  const known = patterns.get(route)
  if (known?.path === path) return known.segments
  const segments = parsePagePath(path.startsWith("/") ? path : `/${path}`)
  patterns.set(route, { path, segments })
  return segments
}

export function matchHref(match: Pattern, params: PathParams): string {
  const query = customSearchCodec()?.stringify({})
  return namedPath(match, params, "/") + (query ? `?${query}` : "")
}

function namedPath(route: Pattern, params: PathParams, baseURL: string): string {
  const literal = (text: string) => text.replace(/[%?#]/g, encodeURIComponent)
  const text = (value: string | string[]) => encodeURIComponent(Array.isArray(value) ? value.join("/") : value)
  const missing = (name: string) => new Error(`Route "${route.name}" needs the param "${name}"`)
  const segments = segmentsOf(route).flatMap((segment) => {
    switch (segment.kind) {
      case "static":
        return [literal(segment.text)]
      case "catchAll":
      case "optionalCatchAll": {
        const value = params[segment.name]
        if (value === undefined || value === null || (Array.isArray(value) && !value.length)) {
          if (segment.kind === "optionalCatchAll") return []
          throw missing(segment.name)
        }
        return (Array.isArray(value) ? value : [value]).map(encodeURIComponent)
      }
      case "param":
      case "optional": {
        const value = params[segment.name]
        if (value === undefined || value === null || value === "") {
          if (segment.kind === "optional") return []
          throw missing(segment.name)
        }
        return [text(value)]
      }
      case "mixed":
        return [
          fillMixed(
            segment.parts,
            (name) => {
              const value = params[name]
              if (value !== undefined && value !== null && value !== "") return text(value)
              if (segment.parts.some((part) => typeof part !== "string" && part.optional && part.param === name))
                return undefined
              throw missing(name)
            },
            literal,
          ),
        ]
    }
  })
  const path = segments.join("/") || "/"
  return `${baseURL.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`
}

const UNBASED = /^(?:\/\/|[^/])/
const warnedSchemes = new Set<string>()

/** `path` under `baseURL`; a target whose scheme `app.linkProtocols` does not list becomes `#`. */
export function withBase(path: string, baseURL: string): string {
  const scheme = blockedScheme(path)
  if (scheme !== undefined) {
    if ((import.meta as { dev?: boolean }).dev && !warnedSchemes.has(scheme)) {
      warnedSchemes.add(scheme)
      logClient("warn", `[hamur] ${diagnostic(HAMUR_W3003, { scheme })}`)
    }
    return "#"
  }
  return UNBASED.test(path) ? path : `${baseURL.replace(/\/+$/, "")}/${path.replace(/^\//, "")}`
}

/** `RenderContext.href` / `ClientContext.href`: a string gets `withBase`, a location `locationHref`; both under `baseURL`. With `hash` an app path is written `#/<path>`. `origin` is the one `output` of `app/reroute.ts` sees, the page's without it. */
export function createHref(
  routes: NamedRoute[],
  baseURL: string,
  trailingSlash?: string,
  hash?: boolean,
  origin?: string,
): (to: string | RouteLocation) => string {
  const plain = (to: string | RouteLocation) =>
    typeof to === "string" ? withBase(to, baseURL) : locationHref(routes, to, baseURL)
  const formed = (to: string | RouteLocation) => shownHref(plain(to), baseURL, trailingSlash, origin)
  const href = hash ? (to: string | RouteLocation) => hashed(formed(to), baseURL) : formed
  hrefTables.set(href, routes)
  return href
}

/** `createHref` for a root without a route table, such as an island's: it takes a path only. */
export function createPathHref(baseURL: string, trailingSlash?: string): (path: string) => string {
  return (path) => shownHref(withBase(path, baseURL), baseURL, trailingSlash)
}

function shownHref(based: string, baseURL: string, trailingSlash?: string, origin?: string): string {
  const href = rerouteOutput(based, baseURL, origin ?? rerouteOrigin())
  return trailingSlash === "always" ? slashed(href, baseURL) : href
}

function hashed(href: string, baseURL: string): string {
  return href.startsWith("/") && !href.startsWith("//") ? `#${withoutBase(href, baseURL)}` : href
}

function slashed(href: string, baseURL: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href
  const [, path, rest] = /^([^?#]*)(.*)$/s.exec(href)!
  return `${slashForm(path!, baseURL) ?? path}${rest}`
}

const hrefTables = new WeakMap<object, NamedRoute[]>()

/** The route table a `createHref` function was built from; the server's `useRouter()` resolves with it. */
export function routesOfHref(href: unknown): NamedRoute[] | undefined {
  return typeof href === "function" ? hrefTables.get(href) : undefined
}

export function withoutBase(path: string, baseURL: string): string {
  if (UNBASED.test(path)) return path
  const [, pathname, rest] = /^([^?#]*)(.*)$/s.exec(path)!
  const stripped = stripBase(pathname!, baseURL)
  return stripped === undefined ? path : stripped + rest
}
