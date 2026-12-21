import { cachesAnswers, createRouteRules } from "../shared/route-rules.ts"
import type { HamurContext } from "./context.ts"
import { createRouteTable } from "../app/routes.ts"
import { createRouter } from "../router/index.ts"
import { flatten, isDynamic, isDynamicPage, lazyRoutes, pageUrl, refusesParams } from "./prerender.ts"

/** The paths without params of a page or a `GET` server route whose merged rule caches, for `hamur warm`. */
export function cachedPaths(hamur: HamurContext): string[] {
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  const fixed = hamur.fixedParams ?? {}
  const table = createRouteTable(lazyRoutes(hamur.routes))
  const answersGet = new Set(
    hamur.serverRoutes.filter(({ method }) => method === undefined || method === "GET").map(({ path }) => path),
  )
  const server = createRouter<boolean>({ escapes: false })
  for (const path of new Set(hamur.serverRoutes.map((route) => route.path))) server.insert(path, answersGet.has(path))
  const pages = flatten(hamur.routes)
    .filter((route) => !route.pathless && !isDynamicPage(route.path))
    .map((route) => pageUrl(route.path))
    .filter((path) => !refusesParams(table, fixed, path) || server.match(path)?.data === true)
  const handlers = [...answersGet].filter((path) => !isDynamic(path))
  return [...new Set([...pages, ...handlers])].filter((path) => cachesAnswers(rules.match(path).rule)).sort()
}
