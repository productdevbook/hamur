import { createRouteRules, type RouteRules, type RuleScope } from "./route-rules.ts"
import { stripBase } from "./url.ts"

export interface RoutedEntry {
  route?: string
  method?: string
}

/** Throws a TypeError when `route` is not a route-rule pattern: it must start with `/`, and `**` may only be its last segment. */
export function assertRoutePattern(route: string): void {
  createRouteRules({ [route]: {} }, true)
}

const exact = new WeakMap<RoutedEntry, RouteRules>()
const folded = new WeakMap<RoutedEntry, RouteRules>()

const methodApplies = (entry: RoutedEntry, method: string): boolean =>
  entry.method === undefined || entry.method === method || (entry.method === "GET" && method === "HEAD")

function rulesOf(entry: RoutedEntry, route: string, caseSensitive: boolean): RouteRules {
  const compiled = caseSensitive ? exact : folded
  let rules = compiled.get(entry)
  if (!rules) compiled.set(entry, (rules = createRouteRules({ [route]: {} }, caseSensitive)))
  return rules
}

/**
 * True when a middleware entry applies to a request: its `route` (route-rule syntax) matches the path below `baseURL`
 * and its `method` is the request method (`GET` also covers `HEAD`). An entry with neither applies to every request.
 * `caseSensitive` is the app's `app.caseSensitive`: with `false` the pattern matches in any case.
 */
export function appliesToRequest(
  entry: RoutedEntry,
  pathname: string,
  method: string,
  baseURL: string,
  caseSensitive: boolean,
): boolean {
  if (!methodApplies(entry, method)) return false
  if (entry.route === undefined) return true
  const path = stripBase(pathname, baseURL)
  return path !== undefined && rulesOf(entry, entry.route, caseSensitive).match(path).matches.length > 0
}

/** What `appliesToRequest` answers for every request of `scope`; `undefined` where only the request tells. */
export function appliesWithin(
  entry: RoutedEntry,
  { method, shapes }: RuleScope,
  caseSensitive: boolean,
): boolean | undefined {
  if (!methodApplies(entry, method)) return false
  if (entry.route === undefined) return true
  const { constant } = rulesOf(entry, entry.route, caseSensitive).within({ method: "GET", shapes })
  return constant && constant.matches.length > 0
}
