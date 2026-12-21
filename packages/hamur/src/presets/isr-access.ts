import type { HamurContext } from "../build/context.ts"
import { guardedPages } from "../build/client-paths.ts"
import { buildLogger } from "../log/index.ts"
import { envTargetName } from "../shared/env-ref.ts"
import {
  accessRuleOf,
  createRouteRules,
  decodeSegment,
  isrSeconds,
  matchRule,
  pathSegments,
  routeRuleKeys,
  ruleSegments,
  samplePath,
  splitRuleKey,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { shown } from "./access-rules.ts"
import { overlaps } from "./vercel-proxy.ts"

const ACCESS = ["basicAuth", "ipRestriction"] as const

interface AccessGuard {
  key: string
  name: (typeof ACCESS)[number]
  /** The patterns of the pages and files the key stands for, as a platform route can hold them. */
  pages: string[]
}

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

const getKeys = (hamur: HamurContext) =>
  routeRuleKeys(hamur.routeRules ?? {}).filter(({ method }) => method === undefined || method === "GET")

const accessGuards = (hamur: HamurContext): AccessGuard[] =>
  getKeys(hamur).flatMap(({ key, pattern, entries }) =>
    ACCESS.filter((name) => entries.some((entry) => entry[name])).map((name) => ({
      key,
      name,
      pages: [...new Set(guardedPages(pattern).flatMap(routable))],
    })),
  )

const ANY: RuleSegment[] = [{ kind: "rest" }]

/** The paths the `rewrite` target of a key with these segments can name; a target the build cannot read can be any path. */
function targetSegments(to: string, key: RuleSegment[]): RuleSegment[] {
  if (envTargetName(to) !== undefined) return ANY
  const path = to.replace(/[?#].*$/s, "")
  if (/[%\\]|\/\/|\/\.{1,2}(?:\/|$)/.test(path)) return ANY
  const several = new Set(
    key.flatMap((segment) => (segment.kind === "rest" || segment.kind === "optional" ? [`:${segment.name}`] : [])),
  )
  const segments: RuleSegment[] = []
  for (const text of path.split("/").filter(Boolean)) {
    if (text === "**") return [...segments, { kind: "rest" }]
    if (/^:[A-Za-z_][A-Za-z0-9_]*$/.test(text) && !several.has(text)) segments.push({ kind: "one" })
    else if (/[:*]/.test(text)) return ANY
    else segments.push({ kind: "static", text })
  }
  return segments
}

export interface IsrAccess {
  /** The patterns whose requests go to the main function before any prerender function is asked. */
  first: string[]
  /** Whether a pattern's own pages are under an access rule, or a rewrite may answer them with one that is. */
  guarded(pattern: string): boolean
}

/**
 * What the access rules take from the platform's cache, which answers before the app runs: `isr` are the patterns with an active
 * `isr`. `first` holds each access-rule key and each key whose `rewrite` may lead to a guarded page, where it overlaps one of them.
 */
export function isrAccess(hamur: HamurContext, isr: string[]): IsrAccess {
  const guards = accessGuards(hamur)
  if (!guards.length) return { first: [], guarded: () => false }
  const ruleOf = accessRuleOf(hamur.routeRules)
  const pages = guards.flatMap((guard) => guard.pages)
  const guardSegments = pages.map(ruleSegments)
  const underGuard = (to: string, key: RuleSegment[]): boolean => {
    const target = targetSegments(to, key)
    if (target.every((segment) => segment.kind === "static"))
      return (
        ruleOf(`/${target.map((segment) => encodeURIComponent((segment as { text: string }).text)).join("/")}`) !==
        undefined
      )
    return guardSegments.some((guard) => overlaps(guard, target))
  }
  const rewrites = getKeys(hamur).filter(({ pattern, entries }) => {
    const segments = ruleSegments(pattern)
    return entries.some((entry) => typeof entry.rewrite === "string" && underGuard(entry.rewrite, segments))
  })
  const cached = isr.map(ruleSegments)
  const first = [...pages, ...rewrites.flatMap(({ pattern }) => routable(pattern))].filter((pattern) => {
    const segments = ruleSegments(pattern)
    return cached.some((one) => overlaps(one, segments))
  })
  return {
    first: [...new Set(first)],
    guarded(pattern) {
      const path = samplePath(pattern)
      const { raw, decoded } = pathSegments(path)
      return (
        ruleOf(path) !== undefined ||
        rewrites.some((key) => matchRule(ruleSegments(key.pattern), decoded, raw) !== undefined)
      )
    },
  }
}

/** One line per access rule that guards `isr` paths, on the presets whose platform keeps an `isr` answer. */
export function reportGuardedIsr(hamur: HamurContext, platform: "vercel" | "netlify"): void {
  const guards = accessGuards(hamur)
  if (!guards.length) return
  const table = createRouteRules(hamur.routeRules)
  const ruleOf = accessRuleOf(hamur.routeRules)
  const isr = getKeys(hamur).filter(({ entries }) => entries.some((entry) => isrSeconds(entry) !== undefined))
  for (const { key, name, pages } of guards) {
    const { pattern } = splitRuleKey(key)
    const guard = ruleSegments(pattern)
    const sample = pathSegments(samplePath(pattern))
    const lifted = isrSeconds(table.match(samplePath(pattern)).rule) === undefined
    const parts = new Set<string>()
    for (const cached of isr) {
      const segments = ruleSegments(cached.pattern)
      if (!pages.some((page) => overlaps(ruleSegments(page), segments))) continue
      const path = samplePath(cached.pattern)
      const { raw, decoded } = pathSegments(path)
      if (ruleOf(path) && matchRule(guard, decoded, raw)) parts.add(cached.pattern)
      else if (!lifted || !matchRule(segments, sample.decoded, sample.raw)) parts.add(pattern)
    }
    if (parts.size)
      buildLogger("hamur").info(
        `Route rule ${JSON.stringify(key)} ${name} guards isr paths; the server answers them after the rule and the ${platform} platform keeps no copy: ${shown([...parts].toSorted())}`,
      )
  }
}
