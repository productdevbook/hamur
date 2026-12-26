import { type RequestInput } from "../../shared/request-input.ts"
import { pagePatterns, type LazyRoute, type RouteTable, type TableMatch } from "../../app/routes.ts"
import { expandOptional, MalformedPathError, parsePattern, type RequestPath } from "../../router/index.ts"
import { acceptsHtml } from "../../server/handler.ts"
import { sameShape, type LazyServerRoute, type ServerPathMatch, type ServerRouter } from "../../server/routes.ts"
import type { PathShape } from "../../shared/route-rules.ts"
import { redirectedForm, type TrailingSlash } from "../../shared/url.ts"
import type { EntryPlans } from "./plan.ts"

const ANY = "*"
/** A pattern of static segments whose characters a URL path carries as they are, so the path a client sends is the pattern itself. */
const PLAIN = /^\/[\w\-.~!$&'()+,;=@/]*$/

/** What answers one method of an entry. */
export type Terminal =
  | { kind: "handler"; route: LazyServerRoute; negotiates: boolean }
  | { kind: "options"; allow: string }
  | { kind: "not allowed"; allow: string; allowWithOptions: string }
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
  /** A page that is not a catch-all matches, handlers of a catch-all page's shape take no `GET`, or the page router refused the path: a page answers whatever the request accepts. */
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

/** The terminals of the handlers at a path; `paged`: a page reads there, so `GET` and `HEAD` are its own where no handler takes them. */
function terminalsOf(
  methods: ReadonlyMap<string, LazyServerRoute> | undefined,
  { negotiates, paged }: { negotiates: boolean; paged: boolean },
): Pick<PlanEntry, "methods" | "other"> {
  if (!methods) return { methods: new Map(), other: NONE }
  const named = [...methods.keys()].filter((method) => method !== ANY)
  const taken = paged ? [...named, "GET"] : named
  const allow = allowOf(taken, false)
  const allowWithOptions = allowOf(taken, true)
  const terminal = (method: string): Terminal => {
    const route = methods.get(method) ?? (method === "HEAD" ? methods.get("GET") : undefined) ?? methods.get(ANY)
    if (route) return { kind: "handler", route, negotiates: reads(method) && negotiates }
    if (paged && reads(method)) return NONE
    if (method === "OPTIONS") return { kind: "options", allow: allowWithOptions }
    return { kind: "not allowed", allow, allowWithOptions }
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

function copied(params: Record<string, string | string[]>): Record<string, string | string[]> {
  const own = { ...params }
  for (const name of Object.keys(own)) {
    const value = own[name]
    if (Array.isArray(value)) own[name] = [...value]
  }
  return own
}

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
  const statics = new Set<string>()
  const addStatic = (pattern: string) => {
    if (PLAIN.test(pattern)) statics.add(`${base}${pattern}`)
  }
  for (const route of serverRoutes) addStatic(route.path)
  const addPage = (pattern: string) => {
    for (const path of expandOptional(pattern)) addStatic(path)
  }
  const visit = (list: readonly LazyRoute[]) => {
    for (const page of list) {
      addPage(page.path)
      for (const alias of page.aliases ?? []) addPage(alias)
      if (page.children.length) visit(page.children)
    }
  }
  visit(routes)
  const asksApp = hasMatchers(routes)
  /** By handler pattern, then by page patterns and refusals. */
  const entries = new Map<string | undefined, Map<string, PlanEntry>>()
  const exact = new Map<string, PathFacts & { emptyParams: boolean }>()

  const entryOf = (routed: Matched<ServerPathMatch>, paged: Matched<TableMatch>): PlanEntry => {
    const route = routed.value?.path
    const own = paged.value && pagePatterns(paged.value)
    const malformed =
      routed.malformed || paged.malformed ? { routes: routed.malformed, page: paged.malformed } : undefined
    const pages = own ? (own.length === 1 ? own[0]! : own.join("\u0001")) : ""
    const key = malformed ? `${pages}\u0000${malformed.routes}${malformed.page}` : pages
    let ofRoute = entries.get(route)
    if (!ofRoute) entries.set(route, (ofRoute = new Map()))
    let entry = ofRoute.get(key)
    if (entry) return entry
    const negotiates =
      route !== undefined &&
      own !== undefined &&
      own.flatMap(expandOptional).some((pattern) => sameShape(pattern, route))
    const methods = routed.value?.methods
    const left = negotiates && !methods?.has("GET") && !methods?.has(ANY)
    const concrete = left || malformed?.page === true || (own !== undefined && !own[0]!.includes("**"))
    entry = {
      route,
      page: own,
      shapes: [
        ...(route === undefined ? [] : [{ patterns: [parsePattern(route, { escapes: false })], caseSensitive: true }]),
        ...(own ? [{ patterns: expandOptional(own[0]!).map((path) => parsePattern(path)), caseSensitive }] : []),
      ],
      concrete,
      malformed,
      ...(routed.malformed
        ? { methods: new Map(), other: MALFORMED }
        : terminalsOf(methods, { negotiates, paged: concrete })),
      plans: undefined,
    }
    ofRoute.set(key, entry)
    return entry
  }

  const routeAt = (path: string, shared: RequestPath) => refused(() => serverRouter.at(path, shared))
  const pageAt = (path: string, shared?: RequestPath) => refused(() => table.match(path, shared))
  const lowerCasedOf = (page: TableMatch | undefined) => page?.canonical && `${base}${page.canonical}`

  const slashedOf = (path: string): string | undefined => {
    const slashed = redirectedForm(path, baseURL, trailingSlash)
    return slashed !== undefined && pageAt(slashed).value ? slashed : undefined
  }

  const resolve = (path: string): PathFacts => {
    const shared = {}
    const routed = routeAt(path, shared)
    const paged = pageAt(path, shared)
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
    const shared = {}
    const routed = routeAt(path, shared)
    const own = terminalOf(entryOf(routed, { value: undefined, malformed: false }), method)
    const asksPage = own.kind === "handler" ? reads(method) : own.kind === "options" || own.kind === "not allowed"
    return {
      asksApp: true,
      params: routed.value?.params ?? {},
      file: servesFile(path),
      get terminal() {
        return asksPage ? terminalOf(entryOf(routed, pageAt(path, shared)), method) : own
      },
      get entry() {
        return entryOf(routed, pageAt(path, shared))
      },
      get page() {
        return pageAt(path, shared).value
      },
      get lowerCased() {
        return lowerCasedOf(pageAt(path, shared).value)
      },
      get slashed() {
        return slashedOf(path)
      },
    }
  }

  return (path, method) => {
    if (asksApp) return matchedWhenRead(path, method)
    let kept = exact.get(path)
    if (!kept && statics.has(path)) {
      const facts = resolve(path)
      kept = { ...facts, emptyParams: Object.keys(facts.params).length === 0 }
      exact.set(path, kept)
    }
    const { entry, params, page, lowerCased, slashed, file } = kept ?? resolve(path)
    return {
      asksApp: false,
      entry,
      terminal: terminalOf(entry, method),
      params: kept?.emptyParams ? {} : kept ? copied(params) : params,
      page,
      lowerCased,
      slashed,
      file,
    }
  }
}

/** The handler route that answers the request: the path has one for its method, and no page of its shape takes a request that accepts HTML. */
export function answeringRoute({ terminal }: Found, request: RequestInput): LazyServerRoute | undefined {
  return terminal.kind === "handler" && !(terminal.negotiates && acceptsHtml(request)) ? terminal.route : undefined
}

/** The handler pattern or the page route path that answers a request, for the request log, spans, CDN tags and error hooks. */
export function foundRoute(found: Found, request: RequestInput): string | undefined {
  if (found.terminal.kind === "malformed") return undefined
  return answeringRoute(found, request)?.path ?? found.page?.chain.at(-1)?.path
}
