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

/** A middleware route is a rule key matched as GET. Its separate method filters the actual request. */
function middlewarePattern(route: string, caseSensitive: boolean) {
  const { method, pattern } = splitRuleKey(String(route))
  const matcher = compilePattern(pattern, caseSensitive)
  return method === undefined || method === "GET" ? matcher : false
}

export function assertRoutePattern(route: string): void {
  middlewarePattern(route, true)
}

const exact = new WeakMap<RoutedEntry, CompiledPattern | false>()
const folded = new WeakMap<RoutedEntry, CompiledPattern | false>()

const methodApplies = (entry: RoutedEntry, method: string): boolean =>
  entry.method === undefined || entry.method === method || (entry.method === "GET" && method === "HEAD")

function patternOf(entry: RoutedEntry, route: string, caseSensitive: boolean) {
  const compiled = caseSensitive ? exact : folded
  let pattern = compiled.get(entry)
  if (pattern === undefined) compiled.set(entry, (pattern = middlewarePattern(route, caseSensitive)))
  return pattern
}

/** A rewrite starts a new pass. Within the pass only the method can change between entries. */
export function requestMatcher(pathname: string, baseURL: string, caseSensitive: boolean) {
  let decoded: string[] | undefined
  return (entry: RoutedEntry, method: string): boolean => {
    if (!methodApplies(entry, method)) return false
    if (entry.route === undefined) return true
    if (!decoded) {
      const path = stripBase(pathname, baseURL)
      if (path === undefined) return false
      decoded = pathSegments(path).decoded
    }
    const pattern = patternOf(entry, entry.route, caseSensitive)
    return pattern !== false && matchesPattern(pattern, decoded)
  }
}

/** Whether an entry applies throughout a scope, or undefined if the path decides. */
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
