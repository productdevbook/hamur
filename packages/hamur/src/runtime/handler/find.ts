import { pagePatterns, type LazyRoute, type RouteTable, type TableMatch } from "../../app/routes.ts"
import { expandOptional, MalformedPathError, parsePattern } from "../../router/index.ts"
import { acceptsHtml } from "../../server/handler.ts"
import { sameShape, type LazyServerRoute, type ServerRouter } from "../../server/routes.ts"
import type { PathShape } from "../../shared/route-rules.ts"
import { slashForm, stripBase, type TrailingSlash } from "../../shared/url.ts"
import type { EntryPlans } from "./plan.ts"

const ANY = "*"
/** A pattern of static segments whose characters a URL path carries as they are, so the path a client sends is the pattern itself. */
const PLAIN = /^\/[\w\-.~!$&'()+,;=@/]*$/

/** What answers one method of an entry. */
export type Terminal =
  | { kind: "handler"; route: LazyServerRoute; negotiates: boolean }
  | { kind: "options"; allow: string }
  | { kind: "not allowed"; allow: string; allowWithOptions: string; negotiates: boolean }
  | { kind: "malformed" }
  | { kind: "none" }

/**
 * What a path has, the same object for every path with the same handler pattern, page patterns and refusals. A
 * terminal stands where the stage it belongs to runs, so the 400, the 405, `Vary: accept` and the redirects keep their place.
 */
export interface PlanEntry {
  /** The pattern of the handler routes at the path. */
  route: string | undefined
  /** The patterns of the page the path renders, as `pagePatterns` gives them. */
  page: readonly string[] | undefined
  /** What the route rules know of its paths, the handler pattern's and the page's; none for a path without either. */
  shapes: readonly PathShape[]
  /** A page that is not a catch-all matches, or the page router refused the path: a page answers whatever the request accepts. */
  concrete: boolean
  /** The routers that refused the path's escapes; each answers 400 at the stage that asks it. */
  malformed: { routes: boolean; page: boolean } | undefined
  /** What answers the methods registered at the path, `GET`, `HEAD` and `OPTIONS`. */
  methods: ReadonlyMap<string, Terminal>
  /** What answers every other method. */
  other: Terminal
  /** The plans of its requests, each composed at the first one. */
  plans: EntryPlans | undefined
}

/**
 * The entry of a path and what the path adds to it. Where a page has a param matcher, each read of a page fact matches the
 * path there and then, so the app's matcher runs, and throws, at the stage that asks.
 */
export interface Found {
  /** Reading a page fact runs the app's matcher. */
  asksApp: boolean
  entry: PlanEntry
  /** The entry's terminal for the request's method. */
  terminal: Terminal
  /** The params of the handler pattern. */
  params: Record<string, string | string[]>
  /** The page match of the path. */
  page: TableMatch | undefined
  /** The page path with its static text lower-cased, `app.baseURL` included, where the request has a capital there. */
  lowerCased: string | undefined
  /** The page path with or without its trailing slash, as `app.trailingSlash` asks. */
  slashed: string | undefined
  /** A public file may answer the path, before what else has it. */
  file: boolean
}

export type Finder = (path: string, method: string) => Found

export interface FindContext {
  routes: LazyRoute[]
  table: RouteTable
  serverRoutes: LazyServerRoute[]
  serverRouter: ServerRouter
  baseURL: string
  caseSensitive: boolean
  trailingSlash: TrailingSlash
  /** Whether a public file may answer a path. */
  servesFile: (path: string) => boolean
}

type PathFacts = Omit<Found, "terminal" | "asksApp">

interface Matched<T> {
  value: T | undefined
  malformed: boolean
}

const NONE: Terminal = { kind: "none" }
const MALFORMED: Terminal = { kind: "malformed" }

function allowOf(methods: Iterable<string>, options: boolean): string {
  const allowed = new Set(methods)
  if (allowed.has("GET")) allowed.add("HEAD")
  if (options) allowed.add("OPTIONS")
  return [...allowed].sort().join(", ")
}

function terminalsOf(
  methods: ReadonlyMap<string, LazyServerRoute> | undefined,
  negotiates: boolean,
): Pick<PlanEntry, "methods" | "other"> {
  if (!methods) return { methods: new Map(), other: NONE }
  const named = [...methods.keys()].filter((method) => method !== ANY)
  const allow = allowOf(named, false)
  const allowWithOptions = allowOf(named, true)
  const terminal = (method: string): Terminal => {
    const asksAccept = reads(method) && negotiates
    const route = methods.get(method) ?? (method === "HEAD" ? methods.get("GET") : undefined) ?? methods.get(ANY)
    if (route) return { kind: "handler", route, negotiates: asksAccept }
    if (method === "OPTIONS") return { kind: "options", allow: allowWithOptions }
    return { kind: "not allowed", allow, allowWithOptions, negotiates: asksAccept }
  }
  return {
    methods: new Map(
      [...new Set([...named, "GET", "HEAD", "OPTIONS"])].map((method): [string, Terminal] => [
        method,
        terminal(method),
      ]),
    ),
    other: terminal(ANY),
  }
}

const terminalOf = ({ methods, other }: PlanEntry, method: string): Terminal => methods.get(method) ?? other

const reads = (method: string) => method === "GET" || method === "HEAD"

const hasMatchers = (routes: readonly LazyRoute[]): boolean =>
  routes.some(
    ({ matchers, children, slots }) =>
      matchers !== undefined ||
      hasMatchers(children) ||
      Object.values(slots ?? {}).some((slot) => hasMatchers(slot.routes)),
  )

const refused = <T>(match: () => T | undefined): Matched<T> => {
  try {
    return { value: match(), malformed: false }
  } catch (error) {
    if (error instanceof MalformedPathError) return { value: undefined, malformed: true }
    throw error
  }
}

const copied = (params: Record<string, string | string[]>) =>
  Object.fromEntries(Object.entries(params).map(([name, value]) => [name, Array.isArray(value) ? [...value] : value]))

/**
 * `find(path, method)`: the entry of a path before any step runs. `path` is the `pathname` of the parsed URL the route and
 * access rules read, never a cut of `request.url`, which a runtime may hand over unserialized. In order: the paths of the
 * static route patterns, each resolved at its first request and kept; the handler and page routers; the canonical-path
 * redirects of pages; the not-found entry. A public file that may answer the path is noted beside its entry, which answers when
 * the file is gone. The match has no effect and runs no code of the app: each stage reads what it has, in the app's order.
 */
export function createFinder({
  routes,
  table,
  serverRoutes,
  serverRouter,
  baseURL,
  caseSensitive,
  trailingSlash,
  servesFile,
}: FindContext): Finder {
  const base = baseURL.replace(/\/+$/, "")
  const patterns = new Map<string, Map<string, LazyServerRoute>>()
  for (const route of serverRoutes) {
    let methods = patterns.get(route.path)
    if (!methods) patterns.set(route.path, (methods = new Map()))
    methods.set(route.method ?? ANY, route)
  }
  const statics = new Set<string>()
  const addStatic = (pattern: string) => {
    if (PLAIN.test(pattern)) statics.add(`${base}${pattern}`)
  }
  for (const route of serverRoutes) addStatic(route.path)
  const visit = (list: readonly LazyRoute[]) => {
    for (const page of list) {
      for (const path of [page.path, ...(page.aliases ?? [])].flatMap(expandOptional)) addStatic(path)
      visit(page.children)
    }
  }
  visit(routes)
  const asksApp = hasMatchers(routes)
  const entries = new Map<string, PlanEntry>()
  const exact = new Map<string, PathFacts>()

  const entryOf = (routed: Matched<{ pattern: string }>, paged: Matched<TableMatch>): PlanEntry => {
    const route = routed.value?.pattern
    const own = paged.value && pagePatterns(paged.value)
    const malformed =
      routed.malformed || paged.malformed ? { routes: routed.malformed, page: paged.malformed } : undefined
    const key = `${route ?? ""}\u0000${own?.join("\u0001") ?? ""}\u0000${malformed ? `${malformed.routes}${malformed.page}` : ""}`
    let entry = entries.get(key)
    if (entry) return entry
    const negotiates =
      route !== undefined &&
      own !== undefined &&
      own.flatMap(expandOptional).some((pattern) => sameShape(pattern, route))
    entry = {
      route,
      page: own,
      shapes: [
        ...(route === undefined ? [] : [{ patterns: [parsePattern(route, { escapes: false })], caseSensitive: true }]),
        ...(own ? [{ patterns: expandOptional(own[0]!).map((path) => parsePattern(path)), caseSensitive }] : []),
      ],
      concrete: malformed?.page === true || (own !== undefined && !own[0]!.includes("**")),
      malformed,
      ...(routed.malformed
        ? { methods: new Map(), other: MALFORMED }
        : terminalsOf(route === undefined ? undefined : patterns.get(route), negotiates)),
      plans: undefined,
    }
    entries.set(key, entry)
    return entry
  }

  const pageAt = (path: string) => refused(() => table.match(path))
  const lowerCasedOf = (page: TableMatch | undefined) => page?.canonical && `${base}${page.canonical}`

  const slashedOf = (path: string): string | undefined => {
    if (trailingSlash === "redirect") {
      const below = stripBase(path, baseURL)
      if (below === undefined || below.length < 2 || !below.endsWith("/")) return undefined
      const canonical = path.slice(0, -1)
      return pageAt(canonical).value ? canonical : undefined
    }
    if (trailingSlash !== "always") return undefined
    const slashed = slashForm(path, baseURL)
    return slashed !== undefined && pageAt(slashed).value ? slashed : undefined
  }

  /** The handler pattern at `path`; without a method, what every method shares. */
  const routeAt = (path: string, method: string | undefined) =>
    refused(() => {
      const hit = method === undefined ? undefined : serverRouter.match(path, method)
      if (hit) return { pattern: hit.route.path, params: hit.params }
      const at = serverRouter.methods(path)
      if (!at) return undefined
      const params = method === undefined ? serverRouter.match(path, at.methods[0]!)!.params : {}
      return { pattern: at.path, params }
    })

  /** The facts of `path`; without a method, those a static path keeps. */
  const resolve = (path: string, method: string | undefined): PathFacts => {
    const routed = routeAt(path, method)
    const paged = pageAt(path)
    return {
      entry: entryOf(routed, paged),
      params: routed.value?.params ?? {},
      page: paged.value,
      lowerCased: lowerCasedOf(paged.value),
      slashed: slashedOf(path),
      file: servesFile(path),
    }
  }

  const matchedWhenRead = (path: string, method: string): Found => {
    const routed = routeAt(path, method)
    const own = terminalOf(entryOf(routed, { value: undefined, malformed: false }), method)
    const mayNegotiate = reads(method) && (own.kind === "handler" || own.kind === "not allowed")
    return {
      asksApp: true,
      params: routed.value?.params ?? {},
      file: servesFile(path),
      get terminal() {
        return mayNegotiate ? terminalOf(entryOf(routed, pageAt(path)), method) : own
      },
      get entry() {
        return entryOf(routed, pageAt(path))
      },
      get page() {
        return pageAt(path).value
      },
      get lowerCased() {
        return lowerCasedOf(pageAt(path).value)
      },
      get slashed() {
        return slashedOf(path)
      },
    }
  }

  return (path, method) => {
    if (asksApp) return matchedWhenRead(path, method)
    let kept = exact.get(path)
    if (!kept && statics.has(path)) exact.set(path, (kept = resolve(path, undefined)))
    const { entry, params, page, lowerCased, slashed, file } = kept ?? resolve(path, method)
    return {
      asksApp: false,
      entry,
      terminal: terminalOf(entry, method),
      params: kept ? copied(params) : params,
      page,
      lowerCased,
      slashed,
      file,
    }
  }
}

/** The handler route that answers the request: the path has one for its method, and no page of its shape takes a request that accepts HTML. */
export function answeringRoute({ terminal }: Found, request: Request): LazyServerRoute | undefined {
  return terminal.kind === "handler" && !(terminal.negotiates && acceptsHtml(request)) ? terminal.route : undefined
}

/** The handler pattern or the page route path that answers a request, for the request log, spans, CDN tags and error hooks. */
export function foundRoute(found: Found, request: Request): string | undefined {
  if (found.terminal.kind === "malformed") return undefined
  return answeringRoute(found, request)?.path ?? found.page?.chain.at(-1)?.path
}
