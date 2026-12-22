import type { HamurContext } from "../build/context.ts"
import { sameText } from "../router/fold.ts"
import { envTargetName } from "../shared/env-ref.ts"
import {
  accessRuleOf,
  compilePattern,
  decodeSegment,
  matchRule,
  routeRuleKeys,
  ruleSegments,
  type RuleKey,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { CDN_CACHE_HEADERS } from "../shared/shells.ts"
import { routeOfFile } from "../shared/static.ts"
import { overlaps } from "./vercel-proxy.ts"

const ACCESS = ["basicAuth", "ipRestriction"] as const

export interface AccessGuard {
  key: string
  name: (typeof ACCESS)[number]
  /** The key's pattern and those of the pages whose files it names. */
  pages: string[]
}

export interface AccessPatterns {
  guards: AccessGuard[]
  /** The patterns whose `rewrite`, at once or through another one, may lead to a guarded path, each with the guards it may reach. */
  rewrites: Array<{ pattern: string; guards: AccessGuard[] }>
}

/** Whether every path of `b` matches `a`, their static text compared as `app.caseSensitive` says; unsure counts as no. */
export function covers(a: RuleSegment[], b: RuleSegment[], caseSensitive: boolean): boolean {
  for (let at = 0; ; at++) {
    const x = a[at]
    const y = b[at]
    if (x?.kind === "rest") return true
    if (!x) return !y
    if (!y) return a.slice(at).every((segment) => segment.kind === "optional")
    if (y.kind === "rest" || (y.kind === "optional" && x.kind !== "optional")) return false
    if (x.kind === "static" && (y.kind !== "static" || !sameText(x.text, y.text, caseSensitive))) return false
    if (x.kind === "one" && x.test) return false
  }
}

/** `/a.html` guards the page `/a` too, and a constraint that matches `index.html` for its extension the page of its directory. */
function pagesOf(pattern: string, caseSensitive: boolean): string[] {
  const route = routeOfFile(pattern)
  const out = route === undefined ? [pattern] : [pattern, route]
  const { segments: above, tests } = compilePattern(pattern, caseSensitive)
  const last = above.pop()
  const named = (text: string) =>
    matchRule({ segments: [last!], caseSensitive, tests: tests.slice(-1) }, [text], [text]) !== undefined
  if (last?.kind === "one" && last.test && named("index.html") && !named("index")) {
    const dir = above.map((segment) => `/${segment.kind === "static" ? segment.text : "*"}`).join("")
    out.push(dir || "/", `${dir}/*`)
  }
  return out
}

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

/** What the access rules cover, of the keys a `GET` can meet or, with `every`, of all. */
export function accessPatterns(hamur: HamurContext, every = false): AccessPatterns {
  const { caseSensitive } = hamur.options.app
  const keys = routeRuleKeys(hamur.routeRules ?? {}).filter(
    ({ method }) => every || method === undefined || method === "GET",
  )
  const guards = keys.flatMap(({ key, pattern, entries }) =>
    ACCESS.filter((name) => entries.some((entry) => entry[name])).map((name) => ({
      key,
      name,
      pages: pagesOf(pattern, caseSensitive),
    })),
  )
  if (!guards.length) return { guards, rewrites: [] }
  const ruleOf = accessRuleOf(hamur.routeRules, caseSensitive)
  const rewrites: AccessPatterns["rewrites"] = []
  const reached = (to: string, key: RuleSegment[]): AccessGuard[] => {
    const target = targetSegments(to, key)
    const texts = target.flatMap((segment) => (segment.kind === "static" ? [encodeURIComponent(segment.text)] : []))
    const open = texts.length === target.length && ruleOf(`/${texts.join("/")}`) === undefined
    const direct = open
      ? []
      : guards.filter(({ pages }) => pages.some((page) => overlaps(ruleSegments(page), target, caseSensitive)))
    const through = rewrites.flatMap((one) =>
      overlaps(ruleSegments(one.pattern), target, caseSensitive) ? one.guards : [],
    )
    if (!open && texts.length === target.length && !direct.length) return guards
    return [...new Set([...direct, ...through])]
  }
  let left: RuleKey[] = keys.filter(({ entries }) => entries.some((entry) => typeof entry.rewrite === "string"))
  for (let before = -1; before !== rewrites.length;) {
    before = rewrites.length
    left = left.filter(({ pattern, entries }) => {
      const segments = ruleSegments(pattern)
      const found = entries.flatMap((entry) =>
        typeof entry.rewrite === "string" ? reached(entry.rewrite, segments) : [],
      )
      if (found.length) rewrites.push({ pattern, guards: [...new Set(found)] })
      return !found.length
    })
  }
  return { guards, rewrites }
}

/** The headers a shared cache reads for whether and how long it keeps an answer. */
const SHARED_CACHE_HEADERS = new Set(["cache-control", "expires", ...CDN_CACHE_HEADERS])

/** The headers of a rule a shared cache reads, and the others. */
export function splitCacheHeaders(headers: Record<string, string>): {
  cache: Record<string, string>
  others: Record<string, string>
} {
  const of = (cache: boolean) =>
    Object.fromEntries(
      Object.entries(headers).filter(([name]) => SHARED_CACHE_HEADERS.has(name.toLowerCase()) === cache),
    )
  return { cache: of(true), others: of(false) }
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** One path segment that names itself: no `%` or `\` that the server would read as another path, and not `.` or `..`. */
const PLAIN = String.raw`\.{0,2}[^./%\\\s][^/%\\\s]*`

/** One or more of them, each after its `/`; no lookahead, so RE2 reads it. */
export const PLAIN_PATH = `(?:/${PLAIN})+`

/** The names under which a page's files answer: `/a.html`, `/a/index.html`, `/a/_payload.json`, `/a/_search/…` and their variants. */
const PAGE_FILES = String.raw`(?:\.[^/]*/?|/(?:(?:index|_payload)?(?:\.[^/]*)?/?|_search(?:/.*)?))?`

/** Vercel refuses a longer `src`. */
const MAX_SOURCE = 4096

export interface HeaderGuard {
  /** Whether `pattern` can match a guarded path or a file of a guarded page. */
  meets(pattern: string): boolean
  /** The paths of `pattern` that name themselves, as a regex body. */
  plain(pattern: string): string
  /** `body` as a `src` that matches no guarded path; `undefined` when it is too long to write. */
  outside(body: string): string | undefined
}

/**
 * Keeps a platform's cache header routes off every path an access rule covers or a rewrite may lead to one, since such a header would
 * replace the function's own; `undefined` in an app without an access rule.
 */
export function headerGuard(hamur: HamurContext): HeaderGuard | undefined {
  const { guards, rewrites } = accessPatterns(hamur, true)
  if (!guards.length) return undefined
  const { baseURL, caseSensitive } = hamur.options.app
  const base = escapeRegex(baseURL.replace(/\/+$/, ""))
  const guarded = [
    ...new Set([...guards.flatMap(({ pages }) => pages), ...rewrites.map(({ pattern }) => pattern)]),
  ].map(ruleSegments)
  const files = guarded.flatMap((segments): RuleSegment[][] => {
    if (segments.at(-1)?.kind === "rest") return [segments]
    const below = (...texts: string[]): RuleSegment[] => [
      ...segments,
      ...texts.map((text): RuleSegment => ({ kind: "static", text })),
    ]
    return [
      segments,
      below("index"),
      below("index.html"),
      below("_payload.json"),
      [...below("_search"), { kind: "rest" }],
    ]
  })
  const body = (segments: RuleSegment[], one: string, rest: string) =>
    segments
      .map((segment) =>
        segment.kind === "static"
          ? `/${escapeRegex(decodeSegment(segment.text))}`
          : segment.kind === "rest"
            ? rest
            : segment.kind === "optional"
              ? `(?:/${one})?`
              : `/${one}`,
      )
      .join("")
  const sources = guarded.map(
    (segments) =>
      `${body(segments, "[^/]+", String.raw`(?:/.*|\.[^/]*/?)?`)}${segments.at(-1)?.kind === "rest" ? "" : PAGE_FILES}`,
  )
  const ahead = `(?!${base}(?:${sources.join("|")})$)`
  return {
    meets: (pattern) =>
      [pattern, routeOfFile(pattern)].some(
        (path) => path !== undefined && files.some((segments) => overlaps(segments, ruleSegments(path), caseSensitive)),
      ),
    plain(pattern) {
      const segments = ruleSegments(pattern)
      return `${base}${body(segments, PLAIN, `(?:/${PLAIN})*`)}/?`
    },
    outside(text) {
      const source = `^${ahead}${text}$`
      return source.length > MAX_SOURCE ? undefined : source
    },
  }
}
