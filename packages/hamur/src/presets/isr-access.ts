import type { HamurContext } from "../build/context.ts"
import { buildLogger } from "../log/index.ts"
import {
  accessRuleOf,
  createRouteRules,
  decodeSegment,
  hasConstraint,
  isrSeconds,
  routeRuleKeys,
  ruleSegments,
  samplePath,
} from "../shared/route-rules.ts"
import { shown } from "./access-rules.ts"
import { accessPatterns, covers } from "./guard-patterns.ts"
import { overlaps } from "./vercel-proxy.ts"

/** A pattern as a platform route holds it, a regex constraint read as any one segment, and once more with its text percent-encoded, as a browser sends it. */
function routable(pattern: string): string[] {
  const written = (text: (value: string) => string) =>
    `/${ruleSegments(pattern)
      .map((segment) =>
        segment.kind === "static"
          ? text(segment.text)
          : segment.kind === "rest"
            ? "**"
            : segment.kind === "optional"
              ? `:${segment.name}?`
              : segment.name !== undefined && !segment.test
                ? `:${segment.name}`
                : "*",
      )
      .join("/")}`
  return [written((text) => text), written((text) => encodeURIComponent(decodeSegment(text)).replaceAll("*", "%2A"))]
}

export interface IsrAccess {
  /** The patterns whose requests go to the main function before any prerender function is asked. */
  first: string[]
  /** Whether the main function answers every path of a pattern. */
  guarded(pattern: string): boolean
}

/**
 * What the access rules take from the platform's cache, which answers before the app runs: `isr` are the patterns with an active
 * `isr`. `first` holds each access-rule key and each key whose `rewrite` may lead to a guarded page, where it overlaps one of them.
 */
export function isrAccess(hamur: HamurContext, isr: string[]): IsrAccess {
  const { caseSensitive } = hamur.options.app
  const { guards, rewrites } = accessPatterns(hamur)
  if (!guards.length) return { first: [], guarded: () => false }
  const ruleOf = accessRuleOf(hamur.routeRules, caseSensitive)
  const cached = isr.map(ruleSegments)
  const first = [
    ...new Set([...guards.flatMap(({ pages }) => pages), ...rewrites.map(({ pattern }) => pattern)].flatMap(routable)),
  ].filter((pattern) => cached.some((one) => overlaps(one, ruleSegments(pattern), caseSensitive)))
  return {
    first,
    guarded(pattern) {
      const segments = ruleSegments(pattern)
      return (
        first.some((one) => covers(ruleSegments(one), segments, caseSensitive)) ||
        (segments.every((segment) => segment.kind === "static") && ruleOf(samplePath(pattern)) !== undefined)
      )
    },
  }
}

/**
 * One line per access rule that guards `isr` paths, on the presets whose platform keeps an `isr` answer. It names each pattern whose
 * answers the platform keeps no more: those the rule covers, those a `rewrite` leads there and, on vercel, whose routes to the server come
 * first, an open pattern inside the rule's.
 */
export function reportGuardedIsr(hamur: HamurContext, platform: "vercel" | "netlify"): void {
  const { caseSensitive } = hamur.options.app
  const { guards, rewrites } = accessPatterns(hamur)
  if (!guards.length) return
  const routed = platform === "vercel"
  const table = createRouteRules(hamur.routeRules, caseSensitive)
  const ruleOf = accessRuleOf(hamur.routeRules, caseSensitive)
  const isr = routeRuleKeys(hamur.routeRules).filter(
    ({ method, pattern, entries }) =>
      (method === undefined || (!routed && method === "GET")) &&
      !(routed && hasConstraint(pattern)) &&
      entries.some((entry) => isrSeconds(entry) !== undefined),
  )
  for (const guard of guards) {
    const parts = new Set<string>()
    const add = (pattern: string, rewritten: boolean) => {
      const name = routed ? routable(pattern)[0]! : pattern
      const segments = ruleSegments(name)
      for (const cached of isr) {
        const own = ruleSegments(cached.pattern)
        if (!overlaps(segments, own, caseSensitive)) continue
        if (covers(segments, own, caseSensitive)) {
          if (routed || rewritten || ruleOf(samplePath(cached.pattern))) parts.add(cached.pattern)
        } else if (
          !covers(own, segments, caseSensitive) ||
          isrSeconds(table.match(samplePath(name)).rule) !== undefined
        )
          parts.add(name)
      }
    }
    for (const page of guard.pages) add(page, false)
    for (const rewrite of rewrites) if (rewrite.guards.includes(guard)) add(rewrite.pattern, true)
    if (parts.size)
      buildLogger("hamur").info(
        `Route rule ${JSON.stringify(guard.key)} ${guard.name} guards isr paths; the server answers them after the rule and the ${platform} platform keeps no copy: ${shown([...parts].toSorted())}`,
      )
  }
}
