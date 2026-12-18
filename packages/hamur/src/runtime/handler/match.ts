import type { LazyRoute, RouteTable, TableMatch } from "../../app/routes.ts"
import type { RouteRule } from "../../config/types.ts"
import type { ServerRouter } from "../../server/routes.ts"
import type { getCallContext, ServerFunctionEntry } from "../function.ts"
import { createError } from "../../app/error.ts"
import { FORM_KEY } from "../../app/form.ts"
import { expandOptional, MalformedPathError } from "../../router/index.ts"
import { acceptsHtml, acceptsPage, prefersHtml } from "../../server/handler.ts"
import { sameShape } from "../../server/routes.ts"
import { redirectTarget, slashForm, stripBase } from "../../shared/url.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"

const FUNCTION_PREFIX = "/_hamur/fn/"

/** What matching a request reads: the page records and table, the base, the server router and the handler id table. */
export interface MatchContext {
  routes: LazyRoute[]
  table: RouteTable
  baseURL: string
  serverRouter: ServerRouter
  serverFunctions: Map<string, ServerFunctionEntry>
  /** The static first segments of the server route paths that no page path starts with (`api` of `/api/users/:id`). */
  serverPrefixes: ReadonlySet<string>
}

const firstSegment = (path: string): string | undefined => {
  const first = path.split("/")[1]
  return first && !first.includes(":") && !first.includes("*") ? first : undefined
}

/** The static first segment of each server route path, less those a page path also starts with. */
export function serverPrefixesOf(serverPaths: Iterable<string>, pages: readonly LazyRoute[]): Set<string> {
  const prefixes = new Set<string>()
  for (const path of serverPaths) {
    const first = firstSegment(path)
    if (first) prefixes.add(first)
  }
  const visit = (routes: readonly LazyRoute[]) => {
    for (const page of routes) {
      for (const path of [page.path, ...(page.aliases ?? [])].flatMap(expandOptional)) {
        const first = firstSegment(path)
        if (first) prefixes.delete(first)
      }
      visit(page.children)
    }
  }
  visit(pages)
  return prefixes
}

/**
 * Whether a page or the not-found page may answer `url` when no concrete page matches: under a server route prefix
 * (`/api/...`) only for a request that prefers HTML, as a server route's error does; elsewhere unless `Accept` puts
 * another type before HTML.
 */
export function pageMayAnswer(context: MatchContext, request: Request, url: URL): boolean {
  const below = stripBase(url.pathname, context.baseURL)
  const first = below?.split("/")[1]
  return first !== undefined && context.serverPrefixes.has(first) ? prefersHtml(request) : acceptsPage(request)
}

export function findRoute(context: MatchContext, url: URL): TableMatch | undefined {
  const { table } = context
  try {
    return table.match(url.pathname)
  } catch (error) {
    if (error instanceof MalformedPathError) throw createError({ status: 400 })
    throw error
  }
}

export function matchRoute(context: MatchContext, url: URL): TableMatch {
  const match = findRoute(context, url)
  if (!match) throw createError({ status: 404 })
  return match
}

/** An error page answers a page request, not a server route, a handler call or a `/_hamur/*` endpoint. */
export function answersPage(context: MatchContext, request: Request, url: URL): boolean {
  const { baseURL } = context
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined || path.startsWith("/_hamur/")) return false
  try {
    return !matchServerRoute(context, request, url, { negotiated: false })
  } catch {
    return false
  }
}

/** `getCallContext`: from the URL and the id table alone, so server middleware can read it. */
export function actionCallOf(context: MatchContext, request: Request): ReturnType<typeof getCallContext> {
  const { table, serverRouter, serverFunctions } = context
  try {
    const url = new URL(request.url)
    const id = functionIdOf(context, url.pathname)
    if (id !== undefined) {
      const entry = serverFunctions.get(id)
      return entry && { name: entry.name, calledFrom: "fetch" }
    }
    const routed = serverRouter.match(url.pathname, request.method)?.route.fn
    if (routed) return { name: routed.name, calledFrom: "route" }
    const called = request.method === "POST" ? url.searchParams.get(FORM_KEY) : null
    if (called === null || serverRouter.match(url.pathname, request.method)) return undefined
    const entry = serverFunctions.get(called.split(":", 1)[0]!)
    return entry && table.match(url.pathname) ? { name: entry.name, calledFrom: "form" } : undefined
  } catch {
    return undefined
  }
}

/** The function label the request log writes for a call. */
export function functionLabelOf(context: MatchContext, pathname: string): string | undefined {
  const { serverFunctions } = context
  const id = functionIdOf(context, pathname)
  return id === undefined ? undefined : serverFunctions.get(id)?.label
}

/** The endpoints that run code by id, whose every answer carries the build id. */
export function runsCode(path: string | undefined): boolean {
  return (
    path !== undefined &&
    (path.startsWith(FUNCTION_PREFIX) ||
      serverComponentNameOf(path) !== undefined ||
      serverIslandNameOf(path) !== undefined)
  )
}

export function functionIdOf(context: MatchContext, pathname: string): string | undefined {
  const { baseURL } = context
  const path = stripBase(pathname, baseURL)
  return path?.startsWith(FUNCTION_PREFIX) ? path.slice(FUNCTION_PREFIX.length) : undefined
}

/** `negotiated` is set when a page of the same shape made the answer depend on `Accept`. */
export function matchServerRoute(context: MatchContext, request: Request, url: URL, state: { negotiated: boolean }) {
  const { serverRouter } = context
  let match
  try {
    match = serverRouter.match(url.pathname, request.method)
  } catch (error) {
    if (error instanceof MalformedPathError) throw createError({ status: 400 })
    throw error
  }
  if (!match) return undefined
  if ((request.method === "GET" || request.method === "HEAD") && pageHasPath(context, url, match.route.path)) {
    state.negotiated = true
    if (acceptsHtml(request)) return undefined
  }
  return match
}

/** The `Allow` value (405): when the path has server routes but none for this method and no page serves the request. */
export function allowedMethods(
  context: MatchContext,
  request: Request,
  url: URL,
  rule: RouteRule,
  state: { negotiated: boolean },
): string | undefined {
  const { serverRouter } = context
  let found
  try {
    found = serverRouter.methods(url.pathname)
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
  if (!found || found.methods.includes("*")) return undefined
  if ((request.method === "GET" || request.method === "HEAD") && pageHasPath(context, url, found.path)) {
    state.negotiated = true
    if (acceptsHtml(request)) return undefined
  }
  const allowed = new Set(found.methods)
  if (allowed.has("GET")) allowed.add("HEAD")
  if (rule.cors || request.method === "OPTIONS") allowed.add("OPTIONS")
  return [...allowed].sort().join(", ")
}

/** A catch-all page answers only a request that prefers HTML; `/favicon.ico` or `GET /api/nope` from a client gets the JSON 404. */
export function concretePageExists(context: MatchContext, url: URL): boolean {
  const { table } = context
  try {
    const match = table.match(url.pathname)
    return match !== undefined && !match.chain[match.chain.length - 1]!.path.includes("**")
  } catch (error) {
    if (error instanceof MalformedPathError) return true
    throw error
  }
}

/** Whether a page of its own, whose match takes no parameter, or a server route answers a `GET` of `path`, a path below `baseURL`. */
export function answersPath(context: MatchContext, path: string): boolean {
  const { table, serverRouter, baseURL } = context
  const { pathname } = new URL(`http://app${baseURL.replace(/\/+$/, "")}${path}`)
  try {
    const page = table.match(pathname)
    const pattern = page?.chain.at(-1)!.path
    if (pattern !== undefined && !pattern.includes("**") && Object.values(page!.params).every((value) => !value))
      return true
    return serverRouter.match(pathname, "GET") !== undefined
  } catch (error) {
    if (error instanceof MalformedPathError) return true
    throw error
  }
}

/** The path without its one trailing slash (query kept) when a page matches that form. */
export function withTrailingSlash(context: MatchContext, url: URL): string | undefined {
  const { table, baseURL } = context
  const slashed = slashForm(url.pathname, baseURL)
  if (slashed === undefined) return undefined
  try {
    if (!table.match(slashed)) return undefined
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
  return redirectTarget(`${slashed}${url.search}`)
}

/** The page path with its static text lower-cased (query kept) when the request has a capital there. */
export function lowerCased(context: MatchContext, url: URL): string | undefined {
  const { table, baseURL } = context
  let canonical: string | undefined
  try {
    canonical = table.match(url.pathname)?.canonical
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
  return canonical && redirectTarget(`${baseURL.replace(/\/+$/, "")}${canonical}${url.search}`)
}

export function withoutTrailingSlash(context: MatchContext, url: URL): string | undefined {
  const { table, baseURL } = context
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined || path.length < 2 || !path.endsWith("/")) return undefined
  const canonical = url.pathname.slice(0, -1)
  try {
    if (!table.match(canonical)) return undefined
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
  return redirectTarget(`${canonical}${url.search}`)
}

function pageHasPath(context: MatchContext, url: URL, path: string): boolean {
  const { table } = context
  const page = table.match(url.pathname)
  return (
    page !== undefined &&
    expandOptional(page.chain[page.chain.length - 1]!.path).some((pattern) => sameShape(pattern, path))
  )
}

/** The matched server route pattern or page route path, for the request log only. */
export function routeOf(context: MatchContext, request: Request): string | undefined {
  const { table } = context
  try {
    const url = new URL(request.url)
    const serverMatch = matchServerRoute(context, request, url, { negotiated: false })
    if (serverMatch) return serverMatch.route.path
    return table.match(url.pathname)?.chain.at(-1)?.path
  } catch {
    return undefined
  }
}

/** The route name of the page whose file path below `app/pages` is `pattern` (`/blog/[slug]`, `/blog` for `blog/index`). */
export function pageRouteOf(context: MatchContext, pattern: string): string | undefined {
  const { routes } = context
  const wanted = pattern.length > 1 && pattern.endsWith("/") ? pattern.slice(0, -1) : pattern
  const find = (list: LazyRoute[]): string | undefined => {
    for (const route of list) {
      const file = `/${route.file ?? ""}`
      const at = file.lastIndexOf("/app/pages/")
      if (at !== -1) {
        const key = `/${file.slice(at + "/app/pages/".length).replace(/\.[^./]+$/, "")}`.replace(/\/index$/, "") || "/"
        if (key === wanted) return route.name
      }
      const nested = find(route.children)
      if (nested !== undefined) return nested
    }
    return undefined
  }
  return find(routes)
}
