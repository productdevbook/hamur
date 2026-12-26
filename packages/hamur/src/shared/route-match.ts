import {
  compilePattern,
  matchesPattern,
  pathSegments,
  patternWithin,
  splitRuleKey,
  type CompiledPattern,
  type RuleScope,
} from "./route-rules.ts"
import { stripBase } from "./url.ts"

export interface RoutedEntry {
  route?: string
  method?: string
}

/** Throws a TypeError when `route` is not a route-rule pattern: it must start with `/`, and `**` may only be its last segment. */
export function assertRoutePattern(route: string): void {
  compilePattern(splitRuleKey(route).pattern, true)
}

// A route here was historically matched as a GET rule. The entry's own method filters the actual request.
type MiddlewarePattern = CompiledPattern | false
const exact = new WeakMap<RoutedEntry, MiddlewarePattern>()
const folded = new WeakMap<RoutedEntry, MiddlewarePattern>()

const methodApplies = (entry: RoutedEntry, method: string): boolean =>
  entry.method === undefined || entry.method === method || (entry.method === "GET" && method === "HEAD")

function patternOf(entry: RoutedEntry, route: string, caseSensitive: boolean): MiddlewarePattern {
  const compiled = caseSensitive ? exact : folded
  const known = compiled.get(entry)
  if (known !== undefined) return known
  const { method, pattern } = splitRuleKey(route)
  const matcher = compilePattern(pattern, caseSensitive)
  const value = method === undefined || method === "GET" ? matcher : false
  compiled.set(entry, value)
  return value
}

/** One path per middleware pass. Read the current method each time, even after an earlier step replaced the request. */
export function requestMatcher(pathname: string, baseURL: string, caseSensitive: boolean) {
  let segments: ReturnType<typeof pathSegments> | undefined
  return (entry: RoutedEntry, method: string): boolean => {
    if (!methodApplies(entry, method)) return false
    if (entry.route === undefined) return true
    if (!segments) {
      const path = stripBase(pathname, baseURL)
      if (path === undefined) return false
      segments = pathSegments(path)
    }
    const pattern = patternOf(entry, entry.route, caseSensitive)
    return pattern !== false && matchesPattern(pattern, segments.decoded)
  }
}

/** What the middleware matcher answers for every request of the scope, or undefined if the path decides. */
export function appliesWithin(
  entry: RoutedEntry,
  { method, shapes }: RuleScope,
  caseSensitive: boolean,
): boolean | undefined {
  if (!methodApplies(entry, method)) return false
  if (entry.route === undefined) return true
  const pattern = patternOf(entry, entry.route, caseSensitive)
  if (!pattern) return false
  const result = patternWithin(pattern, shapes)
  return result === "maybe" ? undefined : result === "always"
}
