import { overlaps } from "../presets/vercel-proxy.ts"
import { expandOptional, parsePattern } from "../router/index.ts"
import {
  accessRuleOf,
  everyRouteRule,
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
  const { app, dev } = hamur.options
  const ruleOf = accessRuleOf(rules, app.caseSensitive)
  const assets = `/${assetsPath(hamur)}`
  const elsewhere = (path: string) => !dev && Boolean(app.cdnURL) && path.startsWith(assets)
  const lacking = (beside: string) => (rule: RouteRule) => ruleOf.lacks(rule, elsewhere(beside) ? undefined : beside)
  return {
    path: (path, beside) =>
      !ruleOf.empty &&
      !(assets !== "/" && elsewhere(path)) &&
      ruleOf(path, elsewhere(beside) ? undefined : beside) !== undefined,
    pattern: (pages, beside) => {
      if (ruleOf.empty) return false
      const guards = guardsOf(rules, lacking(beside))
      return pages.flatMap(pageSegments).some((own) => guards.some((guard) => overlaps(guard, own, app.caseSensitive)))
    },
  }
}
