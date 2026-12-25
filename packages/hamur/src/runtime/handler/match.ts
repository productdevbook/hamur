import { requestOf, type RequestInput } from "../../shared/request-input.ts"
import type { LazyRoute, RouteTable, TableMatch } from "../../app/routes.ts"
import type { ServerRouter } from "../../server/routes.ts"
import type { getCallContext, ServerFunctionEntry } from "../function.ts"
import { createError } from "../../app/error.ts"
import { FORM_KEY } from "../../app/form.ts"
import { expandOptional, MalformedPathError } from "../../router/index.ts"
import { acceptsPage, prefersHtml } from "../../server/handler.ts"
import { stripBase } from "../../shared/url.ts"
import { serverComponentNameOf } from "../server-components.ts"
import { serverIslandNameOf } from "../server-islands.ts"
import { answeringRoute, foundRoute, type Finder } from "./find.ts"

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
  find: Finder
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
export function pageMayAnswer(context: MatchContext, request: RequestInput, url: URL): boolean {
  const below = stripBase(url.pathname, context.baseURL)
  const first = below?.split("/")[1]
  return first !== undefined && context.serverPrefixes.has(first)
    ? prefersHtml(requestOf(request))
    : acceptsPage(request)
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
export function answersPage(context: MatchContext, request: RequestInput, url: URL): boolean {
  const { baseURL } = context
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined || path.startsWith("/_hamur/")) return false
  try {
    const found = context.find(url.pathname, request.method)
    return found.terminal.kind !== "malformed" && !answeringRoute(found, request)
  } catch {
    return false
  }
}

/** `getCallContext`: from the current request and the id table, so server middleware can read it. */
export function actionCallOf(context: MatchContext, request: RequestInput): ReturnType<typeof getCallContext> {
  const { table, serverRouter, serverFunctions } = context
  try {
    const url = new URL(request.url)
    const id = functionIdOf(context, url.pathname)
    if (id !== undefined) {
      const entry = serverFunctions.get(id)
      return entry && { name: entry.name, calledFrom: "fetch" }
    }
    const routed = answeringRoute(context.find(url.pathname, request.method), request)?.fn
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

/** Whether a page of its own, whose match takes no parameter, or a server route answers a `GET` of `path`, a path below `baseURL`. */
export function answersPath(context: MatchContext, path: string): boolean {
  const { table, serverRouter, baseURL } = context
  const { pathname } = new URL(`http://app${baseURL.replace(/\/+$/, "")}${path}`)
  try {
    const page = table.match(pathname)
    if (page && Object.values(page.params).every((value) => !value)) return true
    return serverRouter.match(pathname, "GET") !== undefined
  } catch (error) {
    if (error instanceof MalformedPathError) return true
    throw error
  }
}

/** The matched server route pattern or page route path, for the request log only. */
export function routeOf(context: MatchContext, request: RequestInput): string | undefined {
  try {
    return foundRoute(context.find(new URL(request.url).pathname, request.method), request)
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
