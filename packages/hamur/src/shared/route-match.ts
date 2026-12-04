import { createRouteRules, type RouteRules } from "./route-rules.ts"
import { stripBase } from "./url.ts"

export interface RoutedEntry {
  route?: string
  method?: string
}

/** Throws a TypeError when `route` is not a route-rule pattern: it must start with `/`, and `**` may only be its last segment. */
export function assertRoutePattern(route: string): void {
  createRouteRules({ [route]: {} })
}

const compiled = new WeakMap<RoutedEntry, RouteRules>()

/**
 * True when a middleware entry applies to a request: its `route` (route-rule syntax) matches the path below `baseURL`
 * and its `method` is the request method (`GET` also covers `HEAD`). An entry with neither applies to every request.
 */
export function appliesToRequest(entry: RoutedEntry, pathname: string, method: string, baseURL = "/"): boolean {
  if (entry.method !== undefined && entry.method !== method && !(entry.method === "GET" && method === "HEAD"))
    return false
  if (entry.route === undefined) return true
  const path = stripBase(pathname, baseURL)
  if (path === undefined) return false
  let rules = compiled.get(entry)
  if (!rules) compiled.set(entry, (rules = createRouteRules({ [entry.route]: {} })))
  return rules.match(path).matches.length > 0
}
