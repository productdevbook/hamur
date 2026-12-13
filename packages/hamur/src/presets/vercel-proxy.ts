import type { HamurContext } from "../build/context.ts"
import { hasConstraint, routeRuleKeys, ruleSegments, type RuleKey, type RuleSegment } from "../shared/route-rules.ts"

/** Keys that make the function do something to a proxied request or answer, which a CDN rewrite does not. */
const SERVER_KEYS = [
  "redirect",
  "rewrite",
  "headers",
  "noindex",
  "cors",
  "basicAuth",
  "ipRestriction",
  "rateLimit",
  "bodyLimit",
  "timeout",
  "originCheck",
] as const

const OPEN_PATH = /^https:\/\/[^/?#\\@\s$*]+(\/(?:\*\*)?)?$/

/** The target as a Vercel `dest`, or `undefined` when the function must keep the rule: not absolute `https:`, a query, a `:name`, a path before `**`, or a `**` that is not last. */
function cdnTarget(to: string): string | undefined {
  if (!OPEN_PATH.test(to)) return undefined
  return to.replace("**", "$1")
}

/** Whether a request can match both patterns; unsure counts as yes. */
export function overlaps(a: RuleSegment[], b: RuleSegment[]): boolean {
  for (let at = 0; ; at++) {
    const x = a[at]
    const y = b[at]
    if (x?.kind === "rest" || y?.kind === "rest") return true
    if (!x || !y) return [x, y].every((segment) => segment === undefined || segment.kind === "optional")
    if (x.kind === "static" && y.kind === "static" && x.text !== y.text) return false
  }
}

function needsServer(key: RuleKey, own: RuleKey): boolean {
  if (key !== own && !overlaps(ruleSegments(key.pattern), ruleSegments(own.pattern))) return false
  return key.entries.some((entry) => SERVER_KEYS.some((name) => entry[name] !== undefined))
}

/**
 * One `{ src, dest }` per `proxy` rule the CDN can proxy as the function does, most specific first. A rule stays in the
 * function when its key has a method or a regex constraint, its value is a list, or it or a rule that can match the same paths sets a
 * key in `SERVER_KEYS`.
 */
export function vercelProxyRoutes(hamur: HamurContext, source: (pattern: string) => string): unknown[] {
  const keys = routeRuleKeys(hamur.routeRules)
  const routes: unknown[] = []
  for (const key of keys.toReversed()) {
    const to = key.rule?.proxy
    if (key.method !== undefined || hasConstraint(key.pattern) || key.entries.length !== 1 || typeof to !== "string")
      continue
    const dest = cdnTarget(to)
    if (dest === undefined) continue
    const segments = ruleSegments(key.pattern)
    const rests = segments.filter((segment) => segment.kind === "rest").length
    if (rests > 1 || (rests === 1 && segments.at(-1)?.kind !== "rest") || (rests === 0 && to.includes("**"))) continue
    if (keys.some((other) => needsServer(other, key))) continue
    routes.push({ src: source(key.pattern), dest })
  }
  return routes
}
