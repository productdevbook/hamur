import { hasIndexChild, optionalChildren } from "../app/routes.ts"
import { compilePattern, matchRule, pathSegments, routeRulePatternProblem } from "../shared/route-rules.ts"
import type { RouteRecord } from "../scan/types.ts"
import { leaves } from "./prerender.ts"

/** `--routes`, patterns matched like route rule patterns, `!` negating. */
export interface RouteFilter {
  /** The patterns as written, trimmed. */
  patterns: string[]
  /** Whether `path`, a route's path or a URL path, is one the filter keeps. */
  matches(path: string): boolean
  /** Pages the filter keeps and pages the app has. */
  served: number
  total: number
  /** The page routes before the filter. */
  all: RouteRecord[]
}

/** The patterns of a `--routes` value, or the message of what is wrong with it. */
export function parseRoutePatterns(text: string): string[] | string {
  const patterns = text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  if (!patterns.length) return '--routes needs patterns such as "/blog/**"'
  for (const pattern of patterns) {
    const problem = routeRulePatternProblem(pattern.startsWith("!") ? pattern.slice(1) : pattern)
    if (problem) return `--routes ${JSON.stringify(pattern)}: ${problem}`
  }
  return patterns
}

export function createMatcher(patterns: string[], caseSensitive: boolean): (path: string) => boolean {
  const compile = (list: string[]) => list.map((pattern) => compilePattern(pattern, caseSensitive))
  const include = compile(patterns.filter((pattern) => !pattern.startsWith("!")))
  const exclude = compile(patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1)))
  return (path) => {
    const { raw, decoded } = pathSegments(path)
    const hit = (list: ReturnType<typeof compile>) =>
      list.some((pattern) => matchRule(pattern, decoded, raw) !== undefined)
    return (include.length === 0 || hit(include)) && !hit(exclude)
  }
}

/** The routes with only the pages `matches` keeps, and the parents that lead to one. */
function prune(routes: RouteRecord[], keep: Set<RouteRecord>): RouteRecord[] {
  return routes.flatMap((route) => {
    const children = prune(route.children, keep)
    return keep.has(route) || children.length ? [{ ...route, children }] : []
  })
}

const trimSlash = (path: string) => path.replace(/(.)\/$/, "$1")

/** The pages that answer the path of `route`: its index, else its optional children's own, else itself. */
function pagesAt(route: RouteRecord): RouteRecord[] {
  if (hasIndexChild(route))
    return leaves(route.children).filter((page) => trimSlash(page.path) === trimSlash(route.path))
  const optional = optionalChildren(route)
  return optional.length ? optional.flatMap(pagesAt) : [route]
}

/** The pages that answer the path of a layout `matches` keeps, with their last param left out. */
function answering(routes: RouteRecord[], matches: (path: string) => boolean): RouteRecord[] {
  return routes.flatMap((route) => [
    ...(!route.pathless && !hasIndexChild(route) && matches(route.path)
      ? optionalChildren(route).flatMap(pagesAt)
      : []),
    ...answering(route.children, matches),
  ])
}

export function applyRouteFilter(
  routes: RouteRecord[],
  patterns: string[],
  caseSensitive: boolean,
): { routes: RouteRecord[]; filter: RouteFilter } {
  const matches = createMatcher(patterns, caseSensitive)
  const pages = leaves(routes)
  const keep = new Set([...pages.filter((page) => matches(page.path)), ...answering(routes, matches)])
  return {
    routes: prune(routes, keep),
    filter: { patterns, matches, served: keep.size, total: pages.length, all: routes },
  }
}
