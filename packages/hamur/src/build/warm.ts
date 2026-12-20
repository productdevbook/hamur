import { cachesAnswers, createRouteRules } from "../shared/route-rules.ts"
import type { HamurContext } from "./context.ts"
import { createRouteTable } from "../app/routes.ts"
import { flatten, isDynamic, isDynamicPage, lazyRoutes, pageUrl, refusesParams } from "./prerender.ts"

/** The paths without params of a page or a `GET` server route whose merged rule caches, for `hamur warm`. */
export function cachedPaths(hamur: HamurContext): string[] {
  const rules = createRouteRules(hamur.routeRules)
  const fixed = hamur.fixedParams ?? {}
  const table = createRouteTable(lazyRoutes(hamur.routes))
  const pages = flatten(hamur.routes)
    .filter((route) => !route.pathless && !isDynamicPage(route.path))
    .map((route) => pageUrl(route.path))
    .filter((path) => !refusesParams(table, fixed, path))
  const handlers = hamur.serverRoutes
    .filter((route) => (route.method === undefined || route.method === "GET") && !isDynamic(route.path))
    .map((route) => route.path)
  return [...new Set([...pages, ...handlers])].filter((path) => cachesAnswers(rules.match(path).rule)).sort()
}
