import { overlaps } from "../presets/vercel-proxy.ts"
import { expandOptional, parsePattern } from "../router/index.ts"
import {
  accessRuleOf,
  everyRouteRule,
  matchRule,
  pathSegments,
  ruleSegments,
  splitRuleKey,
  type RouteRule,
  type RouteRuleTable,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { routeOfFile } from "../shared/static.ts"
import type { HamurContext } from "./context.ts"
import { assetsPath } from "./asset-name.ts"

/** The URL path of the file `name`, relative to the public output or to `/`, as a request spells it. */
export const fileAddress = (name: string): string =>
  `/${name.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/")}`

/**
 * The patterns of the pages whose path or payload file `pattern` covers: `/a/*` also covers `/a/_payload.json`, the file of `/a`, and a
 * pattern that names a page's file (`/a.html`, `/:name(.*\.html)`) covers the page's other files.
 */
export function guardedPages(pattern: string): string[] {
  const out = [pattern]
  const route = routeOfFile(pattern)
  if (route !== undefined) out.push(route)
  const above = ruleSegments(pattern)
  const last = above.pop()
  const dir = `/${above.map((segment) => (segment.kind === "static" ? segment.text : "*")).join("/")}`
  if (last?.kind === "one") {
    out.push(dir)
    if (last.test?.test("index.html") && !last.test.test("index")) out.push(`${dir === "/" ? "" : dir}/*`)
  }
  return out
}

/** The rule segments that match what the page pattern matches, or more: one list per place an optional param leaves. */
const pageSegments = (page: string): RuleSegment[][] =>
  expandOptional(page).map((pattern) =>
    parsePattern(pattern).flatMap((segment): RuleSegment[] => {
      if (segment.kind === "static") return [segment]
      if (segment.kind === "optional") return [segment]
      if (segment.kind === "optionalCatchAll") return [{ kind: "rest" }]
      return segment.kind === "catchAll" ? [{ kind: "one" }, { kind: "rest" }] : [{ kind: "one" }]
    }),
  )

const guardsOf = (rules: RouteRuleTable, test: (rule: RouteRule) => boolean): RuleSegment[][] =>
  everyRouteRule(rules)
    .filter(([, rule]) => test(rule))
    .flatMap(([key]) => guardedPages(splitRuleKey(key).pattern).map(ruleSegments))

/**
 * Whether `path` is, in another case only, one that an access rule `test` takes may cover: under `app.caseSensitive: false` the page
 * answers both. What `accessRuleOf` says of the exact text stands beside it.
 */
export function guardedInAnyCase(
  rules: RouteRuleTable,
  caseSensitive: boolean,
  test: (rule: RouteRule) => boolean = (rule) => Boolean(rule.basicAuth || rule.ipRestriction),
): (path: string) => boolean {
  const guards = caseSensitive ? [] : guardsOf(rules, test)
  if (!guards.length) return () => false
  const takes = (segment: RuleSegment, text: string | undefined) => {
    if (segment.kind !== "one" || text === undefined) return true
    if (!segment.test) return text !== ""
    return new RegExp(segment.test.source, "i").test(text) || segment.test.test(text.toLowerCase())
  }
  return (path) =>
    [path, routeOfFile(path) ?? path].some((one) => {
      const { raw, decoded } = pathSegments(one)
      const own = decoded.map((text): RuleSegment => ({ kind: "static", text }))
      return guards.some(
        (guard) =>
          overlaps(guard, own, false) &&
          guard.every((segment, at) => takes(segment, decoded[at])) &&
          !matchRule(guard, decoded, raw),
      )
    })
}

export interface GuardedApart {
  /**
   * An access rule covers `path` (percent-encoded, below `app.baseURL`) that does not cover `beside`, the address of a file the build
   * makes of it: neither the path nor what it holds may be written there.
   */
  path(path: string, beside: string): boolean
  /**
   * An access rule that does not cover `beside` has a key, of any method or condition, that may match a path of one of `pages`, the
   * patterns of a page.
   */
  pattern(pages: readonly string[], beside: string): boolean
}

/** With `app.cdnURL` another host serves the files below `app.buildAssetsDir`, where no rule runs. */
export function guardedApart(hamur: HamurContext): GuardedApart {
  const rules = hamur.routeRules ?? {}
  const ruleOf = accessRuleOf(rules)
  const { app, dev } = hamur.options
  const assets = `/${assetsPath(hamur)}`
  const elsewhere = (path: string) => !dev && Boolean(app.cdnURL) && path.startsWith(assets)
  const lacking = (beside: string) => (rule: RouteRule) => ruleOf.lacks(rule, elsewhere(beside) ? undefined : beside)
  const folded = new Map<string, (path: string) => boolean>()
  const inAnyCase = (path: string, beside: string) => {
    let test = folded.get(beside)
    if (!test) folded.set(beside, (test = guardedInAnyCase(rules, app.caseSensitive, lacking(beside))))
    return test(path)
  }
  return {
    path: (path, beside) =>
      !ruleOf.empty &&
      !(assets !== "/" && elsewhere(path)) &&
      (ruleOf(path, elsewhere(beside) ? undefined : beside) !== undefined || inAnyCase(path, beside)),
    pattern: (pages, beside) => {
      if (ruleOf.empty) return false
      const guards = guardsOf(rules, lacking(beside))
      return pages.flatMap(pageSegments).some((own) => guards.some((guard) => overlaps(guard, own, app.caseSensitive)))
    },
  }
}
