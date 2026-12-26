import { splitPath, type Segment } from "../router/index.ts"
import { mayMeet, sameText } from "../router/fold.ts"
import { createError } from "../app/error.ts"
import type { ConfigInput, ROUTE_RULE_KEYS } from "../config/schema.ts"
import type { HamurModuleRouteRules } from "../config/types.ts"
import { merge } from "./merge.ts"
import { NOINDEX } from "./robots.ts"
import { rewriteQuery } from "./rewrite-query.ts"
import { routeOfFile, staticCandidates } from "./static.ts"
import { assertWildcardHost, redirectTarget, rewriteTarget } from "./url.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2470 } from "./diagnostics/server/HAMUR_E2470.ts"
import { HAMUR_E2471 } from "./diagnostics/server/HAMUR_E2471.ts"

export { rewriteQuery }

export interface RouteRuleCache {
  maxAge?: number
  swr?: boolean
  staleMaxAge?: number
  varies?: string[]
  /** `true` (default) keys on the whole query string; a list keys on those names only and the render sees no other parameter. */
  allowQuery?: true | string[]
  /** Only these cookies reach the render and the key, and `Vary: Cookie` is sent. */
  allowCookies?: string[]
  /** Seconds a fill may run (default `30`); `0` or `Infinity` waits indefinitely. */
  maxResolveTime?: number
  /** Cache tags of every entry the rule stores, which `revalidateTag` reaches. */
  tags?: string[]
  /** A built-in or `server.cache.profiles` name that gives `maxAge`, `staleMaxAge` and `clientMaxAge`. */
  profile?: string
  /** Seconds an entry past its stale window is still served when its refresh throws or times out; sent as `stale-if-error`. */
  staleIfError?: number
  /** Bytes; an answer larger than this goes to its request live and is not stored (default half a memory mount's `maxBytes`). */
  maxEntrySize?: number
  /** The request that fills an entry gets each chunk at once while storage gets the whole body when it completes. */
  streamFill?: boolean
  /** `true` sends the cache status as `x-hamur-cache`, a string names the header, `false` sends none; without it `server.cache.statusHeader` decides. */
  statusHeader?: boolean | string
  /** The storage mount, or the tiers of a multi-tier cache, fastest first. */
  base?: string | string[]
}

/** Hamur's keys, declared once as the rows of `ROUTE_RULE_KEYS`, then each module rule key. */
export type RouteRule = ConfigInput<typeof ROUTE_RULE_KEYS> & {
  [K in keyof HamurModuleRouteRules]?: HamurModuleRouteRules[K]
}

/** The lifetime `isr: true` gives; page keys hold the build id, so a deploy ends it. */
export const ISR_FOREVER = 31536000

/** The seconds an active `isr` caches its paths, `undefined` without one or under `isr: false`. */
export function isrSeconds(rule: { isr?: unknown }): number | undefined {
  if (rule.isr === true) return ISR_FOREVER
  return typeof rule.isr === "number" && rule.isr > 0 ? rule.isr : undefined
}

/** Whether a rule caches its paths' answers; an active `isr` caches, and `cache: false` wins over `swr`. */
export function cachesAnswers(rule: { swr?: unknown; cache?: unknown; isr?: unknown }): boolean {
  if (isrSeconds(rule) !== undefined) return true
  if (rule.cache === false) return false
  return Boolean(rule.cache) || (rule.swr !== undefined && rule.swr !== false)
}

/** Whether an entry of `rules` sets an active `isr`. */
export function hasIsrRule(rules: RouteRuleTable | undefined): boolean {
  return Object.values(rules ?? {}).some((value) =>
    (Array.isArray(value) ? value : [value]).some((rule) => isrSeconds(rule) !== undefined),
  )
}

/**
 * The cache settings of a merged rule, `undefined` when it caches nothing. `swr` reads as `{ swr: true, maxAge }` or a profile,
 * `cache` merges over it by key, and an active `isr` gives the lifetime over both as `{ maxAge, swr: true }`.
 */
export function ruleCache(rule: RouteRule): RouteRuleCache | undefined {
  if (!cachesAnswers(rule)) return undefined
  const fromSwr: RouteRuleCache =
    rule.swr === undefined || rule.swr === false
      ? {}
      : typeof rule.swr === "string"
        ? { swr: true, profile: rule.swr }
        : { swr: true, ...(rule.swr === true ? {} : { maxAge: rule.swr }) }
  const fromCache: RouteRuleCache = typeof rule.cache === "string" ? { profile: rule.cache } : rule.cache || {}
  const merged = { ...fromSwr, ...fromCache }
  const isr = isrSeconds(rule)
  if (isr === undefined) return merged
  const { profile: _, ...kept } = merged
  return { ...kept, swr: true, maxAge: isr }
}

/** What a rule entry tests; `value` is a regular expression source matched against the whole value. */
export type Condition =
  { type: "header" | "cookie" | "query"; key: string; value?: string } | { type: "host"; value: string }

/** One entry of a rule list; the first entry whose `has` all hold and whose `missing` none do is the key's rule. */
export type RuleEntry = RouteRule & { when?: { has?: Condition[]; missing?: Condition[] } }

/** `routeRules`, a key `[METHOD " "] pattern` to a rule or a list of entries. */
export type RouteRuleTable = Record<string, RouteRule | RuleEntry[]>

/** What a rule's method key and conditions read; a match without one is a `GET` with no headers, cookies, query or host, as at build. */
export interface RuleRequest {
  method?: string
  headers?: Headers
  cookies?: Record<string, string>
  query?: URLSearchParams
  host?: string
}

export const RULE_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]

/** The keys an entry may set under `when`; the others are read at build or by the client, where no request exists. */
export const WHEN_KEYS = ["redirect", "rewrite", "proxy", "headers", "noindex", "swr", "cache", "ssr"]

/** A pattern's `appLayout`, `scripts` and `noindex` as the client path list carries them. */
export interface AppRule {
  scripts?: false
  appLayout?: string | false
  noindex?: boolean
  robots?: Record<string, boolean>
}

interface CompiledCondition {
  type: Condition["type"]
  key: string
  test?: RegExp
}

interface CompiledEntry {
  rule: RouteRule
  has: CompiledCondition[]
  missing: CompiledCondition[]
}

/**
 * One segment of a rule pattern: `*` and `:name` are `one`, `:name(<regex>)` a `one` whose decoded text `test` matches,
 * `:name?` (last) `optional`, `**` and `**:name` (last) `rest`.
 */
export type RuleSegment =
  | { kind: "static"; text: string }
  | { kind: "one"; name?: string; test?: RegExp }
  | { kind: "optional"; name: string }
  | { kind: "rest"; name?: string }

/** A rule pattern as `matchRule` reads it. */
export interface CompiledPattern {
  segments: RuleSegment[]
  /** The app's `app.caseSensitive`. */
  caseSensitive: boolean
  /** Per segment, what a constraint is tested with; none for a segment without one. */
  tests: RegExp[][]
}

/** What a key's pattern matched: the raw segments `**` stands for and each named param's raw text. */
export interface RuleHit {
  rest: string[]
  params: Record<string, string>
}

interface Compiled {
  key: string
  method?: string
  pattern: string
  matcher: CompiledPattern
  entries: CompiledEntry[]
  tested: string[]
  rank: number[]
}

/** A rule pattern's segments: `/admin/` and `/admin` are one pattern. A request path is segmented by `pathSegments`. */
export function split(pattern: string): string[] {
  const out: string[] = []
  let start = 0
  for (let i = 0; i <= pattern.length; i++) {
    if (i === pattern.length || pattern.charCodeAt(i) === 47) {
      if (i > start) out.push(pattern.slice(start, i))
      start = i + 1
    }
  }
  return out
}

function rank(segments: RuleSegment[], method?: string): number[] {
  const deep = segments.some((segment) => segment.kind === "rest") ? 0 : 1
  const statics = segments.filter((segment) => segment.kind === "static").length
  const constrained = segments.filter((segment) => segment.kind === "one" && segment.test).length
  const singles = segments.filter(
    (segment) => (segment.kind === "one" && !segment.test) || segment.kind === "optional",
  ).length
  return [deep, statics, constrained, -singles, segments.length, method === undefined ? 0 : 1]
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!
  return 0
}

export function decodeSegment(segment: string): string {
  if (!segment.includes("%")) return segment
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/**
 * A request path as the page router segments it (`splitPath`): one leading and one trailing `/` dropped, empty segments kept, so
 * `/admin//help` is `["admin", "", "help"]`; `decoded` holds each segment percent-decoded.
 */
export function pathSegments(path: string): { raw: string[]; decoded: string[] } {
  const raw = splitPath(path)
  return { raw, decoded: raw.map(decodeSegment) }
}

/** The pattern for `matchRule`; throws a `DiagnosticError` with the pattern's problem. */
export function compilePattern(pattern: string, caseSensitive: boolean): CompiledPattern {
  const segments = ruleSegments(pattern)
  const tests = segments.map((segment) => {
    if (segment.kind !== "one" || !segment.test) return []
    return caseSensitive ? [segment.test] : [segment.test, new RegExp(segment.test.source, "i")]
  })
  return { segments, caseSensitive, tests }
}

/** With `caseSensitive` `false` a constraint accepts text it matches as sent or lower-cased, in its own case or any. */
function accepts(tests: RegExp[], text: string, caseSensitive: boolean): boolean {
  if (!tests.length) return true
  if (tests.some((test) => test.test(text))) return true
  if (caseSensitive) return false
  const lower = text.toLowerCase()
  return tests.some((test) => test.test(lower))
}

/** Test decoded segments without collecting params. Only a final rest can consume an empty segment. */
export function matchesPattern({ segments, caseSensitive, tests }: CompiledPattern, path: string[]): boolean {
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!
    if (segment.kind === "rest") return true
    const part = path[i]
    if (segment.kind === "optional" && part === undefined) return segments.length === path.length + 1
    if (part === undefined || part === "") return false
    if (segment.kind === "static") {
      if (!sameText(segment.text, part, caseSensitive)) return false
    } else if (!accepts(tests[i]!, part, caseSensitive)) return false
  }
  return segments.length === path.length
}

/** Capture the raw text only after the decoded path matched, preserving escapes and case. */
export function matchRule(pattern: CompiledPattern, path: string[], raw: string[]): RuleHit | undefined {
  if (!matchesPattern(pattern, path)) return
  const params: Record<string, string> = Object.create(null)
  for (let i = 0; i < pattern.segments.length; i++) {
    const segment = pattern.segments[i]!
    if (segment.kind === "rest") {
      const rest = raw.slice(i)
      if (segment.name !== undefined) params[segment.name] = rest.join("/")
      return { rest, params }
    }
    if (segment.kind !== "static" && segment.name !== undefined && i < path.length) params[segment.name] = raw[i]!
  }
  return { rest: [], params }
}

export interface RouteRuleMatch {
  /** The merged rule; a more specific pattern's value wins, objects merge by key. */
  rule: RouteRule
  /** Each matching rule with what its `**` matched and its params (the key's, then the captures of the entry that applied), least specific first. */
  matches: Array<{ pattern: string; rule: RouteRule; rest: string; params: Record<string, string> }>
}

/** What is known of a path before a request: a router matched it with one of `patterns`, in any case unless `caseSensitive`. */
export interface PathShape {
  patterns: ReadonlyArray<readonly Segment[]>
  caseSensitive: boolean
}

/** The requests of one method whose path has each of `shapes`; with none it may be any path. */
export interface RuleScope {
  method: string
  shapes: readonly PathShape[]
}

/** The rules that may match a request of a scope. */
export interface ScopedRules {
  /** What `match` gives every request of the scope, without the text a `**` or a param matched; `undefined` where only the request tells. */
  constant: RouteRuleMatch | undefined
  /** The keys those rules set. */
  keys: ReadonlySet<string>
  /** `RouteRules.match` for a request of the scope. */
  match(path: string, request?: RuleRequest): RouteRuleMatch
}

export interface RouteRules {
  /** Without `request`, the match of a `GET` with no headers, cookies, query or host. */
  match(path: string, request?: RuleRequest): RouteRuleMatch
  /** The table without the rules that no request of `scope` can match. */
  within(scope: RuleScope): ScopedRules
  /** Every merged rule a `GET` of `path` can get: one per choice of entry, or of none, in each matching key with a condition. */
  variants(path: string): RouteRule[]
  /** Patterns without wildcards whose merged rule has `prerender: true` or `"shell"`. */
  prerenderPaths(): string[]
}

/** The rules reach the server entry as JSON, where `Infinity` would become `null`; `0` waits as long. */
export function finiteRouteRule(rule: RouteRule): RouteRule
export function finiteRouteRule(rule: RouteRule | RuleEntry[]): RouteRule | RuleEntry[]
export function finiteRouteRule(rule: RouteRule | RuleEntry[]): RouteRule | RuleEntry[] {
  if (Array.isArray(rule)) return rule.map((entry) => finiteRouteRule(entry) as RuleEntry)
  return rule.cache && typeof rule.cache === "object" && rule.cache.maxResolveTime === Infinity
    ? { ...rule, cache: { ...rule.cache, maxResolveTime: 0 } }
    : rule
}

/** A key's method and pattern; throws a `DiagnosticError` for a key that starts with something other than one upper-case method and one space. */
export function splitRuleKey(key: string): { method?: string; pattern: string } {
  const slash = key.indexOf("/")
  const head = slash === -1 ? key : key.slice(0, slash)
  if (!/\s/.test(head)) return { pattern: key }
  const method = head.slice(0, -1)
  if (slash !== -1 && head.endsWith(" ") && RULE_METHODS.includes(method)) return { method, pattern: key.slice(slash) }
  throw new DiagnosticError(HAMUR_E2470, { key: JSON.stringify(key), methods: RULE_METHODS.join(", ") })
}

/** What is wrong with a `routeRules` key, its method or its pattern, or `undefined`. */
export function routeRuleKeyProblem(key: string): string | undefined {
  try {
    return routeRulePatternProblem(splitRuleKey(key).pattern)
  } catch (error) {
    return (error as DiagnosticError).text
  }
}

/** What is wrong with a rule's pattern, or `undefined`. */
export function routeRulePatternProblem(pattern: string): string | undefined {
  const parsed = parseRulePattern(pattern)
  return typeof parsed === "string" ? parsed : undefined
}

/** A rule pattern's segments, each constraint compiled; throws a `DiagnosticError` with the pattern's problem. */
export function ruleSegments(pattern: string): RuleSegment[] {
  const parsed = parseRulePattern(pattern)
  if (typeof parsed === "string")
    throw new DiagnosticError(HAMUR_E2471, { pattern, problem: parsed.slice(`Route rule pattern "${pattern}"`.length) })
  return parsed
}

/** Whether a key's pattern has a `:name(<regex>)` segment, which only a server can match. */
export function hasConstraint(pattern: string): boolean {
  return ruleSegments(pattern).some((segment) => segment.kind === "one" && segment.test !== undefined)
}

/** The names a key's pattern defines. */
export function patternParams(pattern: string): string[] {
  return ruleSegments(pattern).flatMap((segment) =>
    segment.kind !== "static" && segment.name !== undefined ? [segment.name] : [],
  )
}

const PARAM_NAME = /^[A-Za-z_][A-Za-z0-9_]*/

/** The index of the `)` that balances the `(` at `open`, a `\` escaping the next character; `-1` when none does. */
function constraintEnd(text: string, open: number): number {
  let depth = 0
  let inClass = false
  for (let i = open; i < text.length; i++) {
    const char = text[i]
    if (char === "\\") i++
    else if (char === "[") inClass = true
    else if (char === "]") inClass = false
    else if (inClass) continue
    else if (char === "(") depth++
    else if (char === ")" && --depth === 0) return i
  }
  return -1
}

function parseRulePattern(pattern: string): RuleSegment[] | string {
  if (!pattern.startsWith("/")) return `Route rule pattern "${pattern}" must start with "/"`
  const texts: string[] = []
  let current = ""
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]!
    if (char === "/") {
      if (current) texts.push(current)
      current = ""
      continue
    }
    const name = char === ":" ? PARAM_NAME.exec(pattern.slice(i + 1))?.[0] : undefined
    if (name === undefined || pattern[i + 1 + name.length] !== "(") {
      current += char
      continue
    }
    const open = i + 1 + name.length
    const end = constraintEnd(pattern, open)
    const close = end === -1 ? pattern.length : end + 1
    if (pattern.slice(open, close).includes("/"))
      return `Route rule pattern "${pattern}": a constraint matches one segment and cannot hold "/"`
    current += pattern.slice(i, close)
    i = close - 1
  }
  if (current) texts.push(current)
  const segments: RuleSegment[] = []
  const names = new Set<string>()
  for (const [index, text] of texts.entries()) {
    const last = index === texts.length - 1
    let segment: RuleSegment
    if (text === "**" || text.startsWith("**:")) {
      if (!last) return `Route rule pattern "${pattern}" may use "**" only as its last segment`
      const name = text.slice(3)
      if (text !== "**" && PARAM_NAME.exec(name)?.[0] !== name) return mixed(pattern)
      segment = text === "**" ? { kind: "rest" } : { kind: "rest", name }
    } else if (text === "*") segment = { kind: "one" }
    else if (text.startsWith(":")) {
      const name = PARAM_NAME.exec(text.slice(1))?.[0]
      if (name === undefined) return mixed(pattern)
      const after = text.slice(1 + name.length)
      if (after === "") segment = { kind: "one", name }
      else if (after === "?") {
        if (!last) return `Route rule pattern "${pattern}" may use an optional param only as its last segment`
        segment = { kind: "optional", name }
      } else if (after.startsWith("(")) {
        const end = constraintEnd(after, 0)
        const source = after.slice(1, end === -1 ? undefined : end)
        if (end !== -1 && end !== after.length - 1) return mixed(pattern)
        let test: RegExp
        try {
          new RegExp(end === -1 ? `(${source}` : source)
          test = new RegExp(`^(?:${source})$`)
          if (end === -1) throw new SyntaxError("Unterminated group")
        } catch (error) {
          return `Route rule pattern "${pattern}": the constraint of :${name} is not a valid regular expression: ${(error as Error).message}`
        }
        segment = { kind: "one", name, test }
      } else return mixed(pattern)
    } else if (text.includes(":")) return mixed(pattern)
    else segment = { kind: "static", text }
    if (segment.kind !== "static" && segment.name !== undefined) {
      if (names.has(segment.name)) return `Route rule pattern "${pattern}" names :${segment.name} twice`
      names.add(segment.name)
    }
    segments.push(segment)
  }
  return segments
}

const mixed = (pattern: string) =>
  `Route rule pattern "${pattern}" mixes text and a param in one segment; use whole-segment params`

function conditionTest(value: string): RegExp {
  new RegExp(value)
  return new RegExp(`^(?:${value})$`)
}

function compileCondition(condition: Condition): CompiledCondition {
  if (condition.type === "host") return { type: "host", key: "", test: conditionTest(condition.value) }
  return {
    type: condition.type,
    key: condition.key,
    ...(condition.value === undefined ? {} : { test: conditionTest(condition.value) }),
  }
}

/** The headers the conditions of a key's entries test, `cookie` for a cookie condition; the query and the host are in every cache key already. */
function testedHeaders(entries: RuleEntry[]): string[] {
  const conditions = entries.flatMap(({ when }) => [...(when?.has ?? []), ...(when?.missing ?? [])])
  return [
    ...new Set(
      conditions.flatMap((condition) =>
        condition.type === "header" ? [condition.key.toLowerCase()] : condition.type === "cookie" ? ["cookie"] : [],
      ),
    ),
  ]
}

/** A cached rule that a condition helped choose varies on the headers tested, so an answer cached for one choice is never served for another. */
function withVaries(rule: RouteRule, tested: string[]): RouteRule {
  if (!tested.length || !cachesAnswers(rule)) return rule
  const cache: RouteRuleCache = typeof rule.cache === "string" ? { profile: rule.cache } : rule.cache || {}
  return { ...rule, cache: { ...cache, varies: [...new Set([...(cache.varies ?? []), ...tested])] } }
}

/** The rules of a path, least specific first, merged by key; a narrower `swr` or `cache` (`false` too) drops a broader `isr`, as a narrower `swr` replaces a broader one. */
function mergeRules(rules: RouteRule[]): RouteRule {
  const merged = merge<RouteRule>(...rules.toReversed())
  const owner = rules.findLastIndex((rule) => rule.isr !== undefined)
  if (owner !== -1 && rules.slice(owner + 1).some((rule) => rule.swr !== undefined || rule.cache !== undefined))
    delete merged.isr
  return merged
}

function compileEntry(entry: RuleEntry): CompiledEntry {
  const { when, ...rule } = entry
  if (!when) return { rule: entry, has: [], missing: [] }
  return { rule, has: (when.has ?? []).map(compileCondition), missing: (when.missing ?? []).map(compileCondition) }
}

/** The named groups of the condition's match, percent-encoded so a capture is one target segment; `undefined` when it does not hold. */
function holds(condition: CompiledCondition, request: RuleRequest): Record<string, string> | undefined {
  const { test } = condition
  const groups = (value: string): Record<string, string> | undefined => {
    if (!test) return {}
    const found = test.exec(value)
    if (!found) return undefined
    const captured: Record<string, string> = Object.create(null)
    for (const [name, text] of Object.entries(found.groups ?? {}))
      if (text !== undefined) captured[name] = encodeURIComponent(text)
    return captured
  }
  switch (condition.type) {
    case "header": {
      const value = request.headers?.get(condition.key)
      return value === null || value === undefined ? undefined : groups(value)
    }
    case "cookie": {
      const { cookies } = request
      if (!cookies || !Object.hasOwn(cookies, condition.key)) return undefined
      return groups(cookies[condition.key]!)
    }
    case "query": {
      for (const value of request.query?.getAll(condition.key) ?? []) {
        const found = groups(value)
        if (found) return found
      }
      return undefined
    }
    case "host": {
      const { host } = request
      return host === undefined ? undefined : groups(host)
    }
  }
}

/** The captures of the entry's `has` conditions when it applies to `request`, else `undefined`. */
function applies(entry: CompiledEntry, request: RuleRequest): Record<string, string> | undefined {
  const captures: Record<string, string> = Object.create(null)
  for (const condition of entry.has) {
    const found = holds(condition, request)
    if (!found) return undefined
    for (const [name, text] of Object.entries(found)) captures[name] = text
  }
  return entry.missing.some((condition) => holds(condition, request) !== undefined) ? undefined : captures
}

/** `GET` also covers `HEAD`, as a `GET` server route answers `HEAD`. */
const methodApplies = (method: string | undefined, requested: string): boolean =>
  method === undefined || method === requested || (method === "GET" && requested === "HEAD")

type Certainty = "never" | "maybe" | "always"

/** The fewest and the most segments of a path that matches a rule's or a route's pattern. */
function lengthsOf(segments: ReadonlyArray<RuleSegment | Segment>): [least: number, most: number] {
  const kind = segments.at(-1)?.kind
  const optional = kind === "optional" || kind === "optionalCatchAll" || kind === "rest"
  const open = kind === "catchAll" || kind === "optionalCatchAll" || kind === "rest"
  return [segments.length - (optional ? 1 : 0), open ? Infinity : segments.length]
}

/**
 * Whether `matchRule` matches the paths of a route's pattern. A wrong `never` drops an access rule, so only two texts at
 * one place that no text matches both, or lengths that cannot meet, prove it; what is not proven is `maybe`.
 */
function certaintyOf(rule: CompiledPattern, route: readonly Segment[], exactRoute: boolean): Certainty {
  const { segments, caseSensitive } = rule
  const [least, most] = lengthsOf(route)
  const [ruleLeast, ruleMost] = lengthsOf(segments)
  const apart = segments.some((segment, at) => {
    const own = route[at]
    return (
      segment.kind === "static" &&
      own?.kind === "static" &&
      !mayMeet(segment.text, own.text, caseSensitive && exactRoute)
    )
  })
  if (apart || least > ruleMost || most < ruleLeast) return "never"
  const covered = segments.every((segment, at) => {
    const own = route[at]
    if (segment.kind === "rest" || own === undefined) return true
    if (segment.kind === "static")
      return (
        own.kind === "static" &&
        (exactRoute ? sameText(segment.text, own.text, caseSensitive) : !caseSensitive && segment.text === own.text)
      )
    if (segment.kind === "one" && segment.test) return false
    // A catch-all may hold an empty segment, which no param matches
    return own.kind !== "catchAll" && own.kind !== "optionalCatchAll"
  })
  return covered && ruleLeast <= least && most <= ruleMost ? "always" : "maybe"
}

function certaintyFor(rule: CompiledPattern, { patterns, caseSensitive }: PathShape): Certainty {
  const [first, ...others] = new Set(patterns.map((route) => certaintyOf(rule, route, caseSensitive)))
  return first === undefined || others.length ? "maybe" : first
}

/** A rule whose target may take text of the path, so each request's own match is needed. */
const readsPath = (segments: RuleSegment[], { redirect, rewrite, proxy }: RouteRule): boolean =>
  (redirect !== undefined || rewrite !== undefined || proxy !== undefined) &&
  segments.some((segment) => segment.kind !== "static")

/** Whether every path of the scope matches, none do, or the request must decide. */
export function patternWithin(matcher: CompiledPattern, shapes: readonly PathShape[]): Certainty {
  const paths = shapes.map((shape) => certaintyFor(matcher, shape))
  if (paths.includes("never")) return "never"
  return paths.includes("always") ? "always" : "maybe"
}

function certaintyWithin({ method, matcher, entries }: Compiled, scope: RuleScope): Certainty {
  const mayPreflight = scope.method === "OPTIONS"
  if (!mayPreflight && !methodApplies(method, scope.method)) return "never"
  const path = patternWithin(matcher, scope.shapes)
  if (path === "never") return "never"
  const settled = entries.every(
    ({ rule, has, missing }) => !has.length && !missing.length && !readsPath(matcher.segments, rule),
  )
  return settled && !mayPreflight ? path : "maybe"
}

/**
 * `/about` matches itself, `/api/*` one segment, `/blog/**` `/blog` and everything below it; the path is segmented by `pathSegments`.
 * A method key matches requests of that method; of a list, the first entry whose conditions hold for `request` is the key's rule.
 * `caseSensitive` is the app's `app.caseSensitive`: with `false` a key matches a path in any case, as the router does.
 */
export function createRouteRules(rules: RouteRuleTable, caseSensitive: boolean): RouteRules {
  const compiled: Compiled[] = Object.entries(rules).map(([key, value]) => {
    const { method, pattern } = splitRuleKey(key)
    const matcher = compilePattern(pattern, caseSensitive)
    const entries: RuleEntry[] = Array.isArray(value) ? value : [value as RuleEntry]
    return {
      key,
      ...(method === undefined ? {} : { method }),
      pattern,
      matcher,
      entries: entries.map(compileEntry),
      tested: testedHeaders(entries),
      rank: rank(matcher.segments, method),
    }
  })
  compiled.sort((a, b) => compare(a.rank, b.rank))

  const match = (path: string, request?: RuleRequest): RouteRuleMatch => matchIn(compiled, path, request)

  function within(scope: RuleScope): ScopedRules {
    const certainties = compiled.map((entry) => certaintyWithin(entry, scope))
    const kept = compiled.filter((_entry, index) => certainties[index] !== "never")
    const matches = kept.flatMap(({ key, entries }) =>
      entries.slice(0, 1).map(({ rule }) => ({ pattern: key, rule, rest: "", params: {} })),
    )
    return {
      constant: certainties.includes("maybe")
        ? undefined
        : { rule: mergeRules(matches.map(({ rule }) => rule)), matches },
      keys: new Set(kept.flatMap(({ entries }) => entries.flatMap(({ rule }) => Object.keys(rule)))),
      match: (path, request) => matchIn(kept, path, request),
    }
  }

  function matchIn(table: Compiled[], path: string, request: RuleRequest = {}): RouteRuleMatch {
    if (table.length === 0) return { rule: {}, matches: [] }
    const { raw, decoded } = pathSegments(path)
    const method = request.method ?? "GET"
    // A preflight asks for the method of the request it precedes, so that method's keys answer it
    const headers = method === "OPTIONS" ? request.headers : undefined
    const preflight = headers?.has("origin") ? headers.get("access-control-request-method")?.toUpperCase() : undefined
    const found: RouteRuleMatch["matches"] = []
    const tested = new Set<string>()
    for (const entry of table) {
      if (!methodApplies(entry.method, method) && !(preflight && methodApplies(entry.method, preflight))) continue
      const hit = matchRule(entry.matcher, decoded, raw)
      if (!hit) continue
      for (const name of entry.tested) tested.add(name)
      for (const one of entry.entries) {
        const captures = applies(one, request)
        if (!captures) continue
        for (const [name, text] of Object.entries(hit.params)) captures[name] = text
        found.push({ pattern: entry.key, rule: one.rule, rest: hit.rest.join("/"), params: captures })
        break
      }
    }
    if (!found.length) return { rule: {}, matches: found }
    return { rule: withVaries(mergeRules(found.map(({ rule }) => rule)), [...tested]), matches: found }
  }

  function variants(path: string): RouteRule[] {
    const { decoded } = pathSegments(path)
    const keys = compiled.filter(
      (entry) => methodApplies(entry.method, "GET") && matchesPattern(entry.matcher, decoded),
    )
    let choices: RouteRule[][] = [[]]
    for (const key of keys) {
      const options: Array<RouteRule | undefined> = []
      for (const one of key.entries) {
        options.push(one.rule)
        if (!one.has.length && !one.missing.length) break
      }
      const last = key.entries[options.length - 1]
      if (!last || last.has.length || last.missing.length) options.push(undefined)
      choices = choices.flatMap((chosen) => options.map((rule) => (rule ? [...chosen, rule] : chosen)))
    }
    const tested = [...new Set(keys.flatMap((key) => key.tested))]
    return choices.map((chosen) => withVaries(mergeRules(chosen), tested))
  }

  return {
    match,
    within,
    variants,
    prerenderPaths: () =>
      [
        ...new Set(
          compiled
            .filter(
              ({ method, matcher }) =>
                (method === undefined || method === "GET") &&
                matcher.segments.every((segment) => segment.kind === "static"),
            )
            .map(({ pattern }) => pattern),
        ),
      ].filter((path) => match(path).rule.prerender === true || match(path).rule.prerender === "shell"),
  }
}

/** A path the pattern matches, each wildcard standing for one segment. */
export const samplePath = (pattern: string): string =>
  `/${ruleSegments(pattern)
    .map((segment) => (segment.kind === "static" ? segment.text : "_"))
    .join("/")}`

/**
 * The keys of `rules` whose merged rule on a path of their own sets `cache.allowCookies` and also varies on `cookie`
 * (a cookie condition adds it) or sets `isr`; `isr` lists those with `isr` only. Read with the matcher the server uses.
 */
export function cookieKeyConflicts(rules: RouteRuleTable, kind: "varies" | "isr", caseSensitive: boolean): string[] {
  const table = createRouteRules(rules, caseSensitive)
  return routeRuleKeys(rules)
    .filter(({ pattern }) =>
      table.variants(samplePath(pattern)).some((rule) => {
        const cache = ruleCache(rule)
        if (kind === "isr")
          return (
            isrSeconds(rule) !== undefined &&
            cache !== undefined &&
            (cache.allowCookies !== undefined || Boolean(cache.varies?.some((name) => name.toLowerCase() === "cookie")))
          )
        return (
          cache?.allowCookies !== undefined && Boolean(cache.varies?.some((name) => name.toLowerCase() === "cookie"))
        )
      }),
    )
    .map(({ key }) => key)
}

/** One key of the table; `rule` is set when the key's rule is the same for every request of its method: an object, or a list whose first entry has no `when`. */
export interface RuleKey {
  key: string
  method?: string
  pattern: string
  entries: RuleEntry[]
  rule?: RouteRule
}

/** A key's value as one rule when it holds for every request: an object, or a list whose first entry has no `when`. */
export function unconditionalRule(value: RouteRule | RuleEntry[]): RouteRule | undefined {
  if (!Array.isArray(value)) return value
  const first = value[0]
  return first && first.when === undefined ? first : undefined
}

/** Every key of the table, least specific first (the order in which `match` merges them). */
export function routeRuleKeys(rules: RouteRuleTable = {}): RuleKey[] {
  return Object.entries(rules)
    .map(([key, value]) => {
      const { method, pattern } = splitRuleKey(key)
      const entries: RuleEntry[] = Array.isArray(value) ? value : [value as RuleEntry]
      const rule = unconditionalRule(value)
      return {
        key,
        ...(method === undefined ? {} : { method }),
        pattern,
        entries,
        ...(rule ? { rule } : {}),
        rank: rank(ruleSegments(pattern), method),
      }
    })
    .sort((a, b) => compare(a.rank, b.rank))
    .map(({ rank: _, ...key }) => key)
}

/** The rules as `[pattern, rule]`, least specific first, of the keys without a method whose rule holds for every request: what the platform files and the client can carry. */
export function sortRouteRules(rules: RouteRuleTable = {}): Array<[string, RouteRule]> {
  return routeRuleKeys(rules).flatMap(({ key, method, rule }): Array<[string, RouteRule]> =>
    method === undefined && rule ? [[key, rule]] : [],
  )
}

/** Every rule of the table as `[key, rule]`, an entry list as one pair per entry without its `when`, least specific first: what the build checks read. */
export function everyRouteRule(rules: RouteRuleTable = {}): Array<[string, RouteRule]> {
  return routeRuleKeys(rules).flatMap(({ key, entries }) =>
    entries.map(({ when: _, ...rule }): [string, RouteRule] => [key, rule]),
  )
}

/**
 * A rewrite rule's target with `**` filled in by `rest`, what the pattern's `**` matched, and each `:name` by `params`; the
 * server and the navigator both call it. A `rest` or a param that would leave the target's prefix (an empty segment before the last,
 * which reads as `//host`; a `.` or `..` segment, encoded or not; a backslash) is the 400 of a malformed path.
 */
export function fillRewrite(to: string, rest: string, params: Record<string, string> = {}): string {
  const target = rewriteTarget(to)
  if (!keepsQuery(target)) return target
  return rewriteTarget(fillTarget(bareTarget(target, rest), rest, params, "app"))
}

/** A redirect or rewrite target for a path its rule's `**` matched nothing of: the `/` before the `**` goes with it, so `/m` under `/m/**` goes to `/films`. */
export function bareTarget(to: string, rest: string): string {
  if (rest !== "") return to
  const bare = to.replace(/^([^*]*)\/\*\*/, "$1")
  return /^(?:[?#]|$)/.test(bare) ? `/${bare}` : bare
}

const VARIABLE = /\*\*|([/=]):([A-Za-z_][A-Za-z0-9_]*)/g

/**
 * Where a target's path starts: a `:name` before it is text of the scheme or the host, never a param, so a request cannot pick the host.
 * Any run of `/` and `\` after the scheme leads to the host, as the URL parser reads `http:/h` and `https:///h`.
 */
function pathStart(to: string): number {
  const lead = /^[A-Za-z][A-Za-z\d+.-]*:[\\/]*|^[\\/]{2,}/.exec(to)?.[0]
  if (lead === undefined) return 0
  const end = to.slice(lead.length).search(/[/?#\\]/)
  return end === -1 ? to.length : lead.length + end
}

/** The `:name` params a target fills, each right after a `/` or a `=` of its path or query. */
export function targetParams(to: string): string[] {
  const start = pathStart(to)
  return [...to.matchAll(VARIABLE)].flatMap((found) =>
    found[2] !== undefined && found.index! >= start ? [found[2]] : [],
  )
}

/** A target with `**` or a `:name` keeps the request query when it has no `?` of its own; a literal target drops it. */
export function keepsQuery(to: string): boolean {
  return to.includes("**") || targetParams(to).length > 0
}

/**
 * How `fillTarget` checks what it fills: `app` (a target on this app) refuses a value that would leave the target's prefix, `upstream`
 * (a proxy target, or a redirect to another origin, whose server may decode `%2F`) also a segment whose decoded text holds `/`, `file`
 * (a platform file line, whose `**` is `:splat`) leaves `**` as given.
 */
export type FillCheck = "app" | "upstream" | "file"

/**
 * The first `**` of `to` becomes `rest`, each `:name` its param; an absent or empty param drops its target segment with the
 * `/` (`/:lang?` absent is `/`). A value goes in as the request had it, so one that would leave the target's prefix (an empty segment
 * before the last, a `.` or `..` segment, encoded or not, a backslash; under `upstream` an encoded `/`) is the 400 of a malformed path.
 */
export function fillTarget(to: string, rest: string, params: Record<string, string>, check: FillCheck): string {
  const start = pathStart(to)
  let filled = false
  const target = to.replace(
    VARIABLE,
    (whole: string, separator: string | undefined, name: string | undefined, at: number) => {
      if (separator === undefined) {
        if (filled) return whole
        filled = true
        if (check !== "file" && !safeRest(rest, check === "upstream")) throw createError({ status: 400 })
        return rest
      }
      if (at < start) return whole
      const value = Object.hasOwn(params, name!) ? params[name!] : undefined
      if (value === undefined || value === "") return separator === "/" ? "" : separator
      if (!safeRest(value, check === "upstream")) throw createError({ status: 400 })
      return `${separator}${value}`
    },
  )
  return to.startsWith("/") && /^(?:[?#]|$)/.test(target) ? `/${target}` : target
}

function safeRest(rest: string, upstream = false): boolean {
  const segments = rest.split("/")
  return segments.every((segment, at) => {
    if (segment === "") return at === segments.length - 1
    let decoded: string
    try {
      decoded = decodeURIComponent(segment)
    } catch {
      return false
    }
    return decoded !== "." && decoded !== ".." && !decoded.includes("\\") && !(upstream && decoded.includes("/"))
  })
}

const SCHEME = /^[A-Za-z][A-Za-z\d+.-]*:/
const PROTOCOL_RELATIVE = /^(?:[\\/]{2}|\\)/

/**
 * `env` first fills a leading `{env:NAME}` of a redirect or proxy target. `**` in a redirect, rewrite or proxy target becomes what
 * `**` matched in the pattern that set that rule (refused when `**` follows the host, `assertWildcardHost`), and each `:name` that
 * rule's param (`fillTarget`); a redirect then goes through `redirectTarget`, a rewrite through `rewriteTarget`.
 */
export function ruleTarget(
  given: string,
  { matches }: RouteRuleMatch,
  key: "redirect" | "proxy" | "rewrite",
  env: (to: string) => string = (to) => to,
): string {
  const to = env(given)
  const owner = [...matches].reverse().find((entry) => entry.rule[key] !== undefined)
  const rest = owner?.rest ?? ""
  const params = owner?.params ?? {}
  if (key === "rewrite") return fillRewrite(to, rest, params)
  assertWildcardHost(to, key === "redirect" ? "Redirect" : "Proxy")
  const absolute = SCHEME.test(to) || PROTOCOL_RELATIVE.test(to)
  const written = key === "redirect" ? bareTarget(to, rest) : to
  const target = fillTarget(written, rest, params, key === "proxy" || absolute ? "upstream" : "app")
  if (key === "redirect") return redirectTarget(target)
  // a relative proxy target is a path on the request's origin; only the config may name another host
  if (!absolute && PROTOCOL_RELATIVE.test(target)) throw createError({ status: 400 })
  return target
}

/** The redirect a matched rule answers, its target filled as `ruleTarget` fills it and carrying the request's `search` as `keepsQuery` says. */
export function ruleRedirect(
  matched: RouteRuleMatch,
  search: string,
  env?: (to: string) => string,
): { to: string; status: number } | undefined {
  const { redirect } = matched.rule
  if (!redirect) return undefined
  const { to, status = 307 } = typeof redirect === "string" ? { to: redirect } : redirect
  const location = ruleTarget(to, matched, "redirect", env)
  if (!search || !keepsQuery(to)) return { to: location, status }
  const hash = location.indexOf("#")
  const before = hash === -1 ? location : location.slice(0, hash)
  const fragment = location.slice(before.length)
  return { to: before.includes("?") ? location : `${before}${search}${fragment}`, status }
}

/** The target a matched rule's `rewrite` fills, before the request's query is put over it (`rewriteQuery`). */
export function ruleRewrite(matched: RouteRuleMatch): string | undefined {
  return matched.rule.rewrite === undefined ? undefined : ruleTarget(matched.rule.rewrite, matched, "rewrite")
}

/** `matchRouteRules`' answer. */
export interface RouteRuleResult {
  rule: RouteRule
  patterns: string[]
  params: Record<string, string>
  redirect?: { to: string; status: number }
  rewrite?: string
}

export interface RouteRuleQuery {
  method?: string
  path: string
  headers?: HeadersInit
  cookies?: Record<string, string>
  host?: string
}

function hostOf(headers: Headers): string | undefined {
  return headers.get("host")?.replace(/:\d+$/, "").toLowerCase()
}

/** What the handler computes for a request, from a compiled table; `path` is below `app.baseURL` and may carry a query. */
export function resolveRouteRules(rules: RouteRules, request: RouteRuleQuery): RouteRuleResult {
  const cut = request.path.search(/[?#]/)
  const path = cut === -1 ? request.path : request.path.slice(0, cut)
  const search = cut === -1 || request.path[cut] === "#" ? "" : request.path.slice(cut).replace(/#.*$/, "")
  const headers = new Headers(request.headers)
  const host = request.host ?? hostOf(headers)
  const matched = rules.match(path, {
    method: (request.method ?? "GET").toUpperCase(),
    headers,
    query: new URLSearchParams(search),
    ...(request.cookies ? { cookies: request.cookies } : {}),
    ...(host === undefined ? {} : { host }),
  })
  const key = (["redirect", "rewrite", "proxy"] as const).find((name) => matched.rule[name] !== undefined)
  const owner = key && matched.matches.findLast((entry) => entry.rule[key] !== undefined)
  const redirect = ruleRedirect(matched, search)
  const rewrite = redirect ? undefined : ruleRewrite(matched)
  return {
    rule: matched.rule,
    patterns: matched.matches.map(({ pattern }) => pattern),
    params: { ...owner?.params },
    ...(redirect ? { redirect } : {}),
    ...(rewrite === undefined ? {} : { rewrite: rewriteQuery(rewriteTarget(rewrite), search) }),
  }
}

/** The rule of a request against a `routeRules` table without a server, by the code the handler runs; the redirects file is not read. `caseSensitive` is the app's `app.caseSensitive`. */
export function matchRouteRules(
  routeRules: RouteRuleTable,
  request: RouteRuleQuery,
  { caseSensitive = true }: { caseSensitive?: boolean } = {},
): RouteRuleResult {
  return resolveRouteRules(createRouteRules(routeRules, caseSensitive), request)
}

const encodedPath = (segments: string[]): string => `/${segments.map(encodeURIComponent).join("/")}`

/**
 * The `basicAuth` or `ipRestriction` rules of a path. `files` holds when a file answers the path, and a request must pass each of them:
 * each file that can (`staticCandidates`) stands for its route (`/admin/index.html` is `/admin`), whose rule decides when it has one,
 * `false` included, and a rule on one of them wins over none. A pattern that names a file (`/sheet.html`, `/:name(.*\.html)`) covers the
 * file at its route too, besides the route's own rule. `route` holds when the page or server router answers: the path's own rule, since
 * a file name that no file serves is a path like any other (`/admin/help.html` is the catch-all's `["help.html"]`).
 */
export function createAccessRules<K extends "basicAuth" | "ipRestriction">(
  rules: RouteRuleTable,
  key: K,
  caseSensitive: boolean,
): {
  match(
    path: string,
    request?: RuleRequest,
  ): { files: Array<Exclude<RouteRule[K], false | undefined>>; route: RouteRule[K] }
  /** No entry sets `key` to a rule; `false` removes one and is not one. */
  empty: boolean
} {
  const empty = !Object.values(rules).some((value) =>
    Array.isArray(value) ? value.some((entry) => entry[key]) : value[key],
  )
  if (empty) return { match: () => ({ files: [], route: undefined }), empty }
  const picked: RouteRuleTable = {}
  const named: RouteRuleTable = {}
  for (const [pattern, value] of Object.entries(rules)) {
    if (!Array.isArray(value)) {
      if (value[key] === undefined) continue
      picked[pattern] = { [key]: value[key] }
      const { method, pattern: path } = splitRuleKey(pattern)
      const route = routeOfFile(path)
      if (value[key] && route) named[method === undefined ? route : `${method} ${route}`] = picked[pattern]
    } else if (value.some((entry) => entry[key] !== undefined)) {
      picked[pattern] = value.map((entry) => ({
        ...(entry.when ? { when: entry.when } : {}),
        ...(entry[key] === undefined ? {} : { [key]: entry[key] }),
      }))
    }
  }
  const compiled = createRouteRules(picked, caseSensitive)
  const files = createRouteRules(named, caseSensitive)
  /** The rule of a pattern that matches `file` for its extension, so not the name without it. */
  const ruleOfFile = (file: string, request?: RuleRequest): RouteRule[K] => {
    const { rule, matches } = compiled.match(file, request)
    if (!rule[key]) return undefined
    const stem = compiled.match(file.replace(/\.[^./]*$/, ""), request).matches.map(({ pattern }) => pattern)
    return matches.some((entry) => entry.rule[key] && !stem.includes(entry.pattern)) ? rule[key] : undefined
  }
  return {
    empty,
    match(path, request) {
      const route = compiled.match(path, request).rule[key]
      const asked = encodedPath(pathSegments(path).decoded)
      const served = staticCandidates(path).map((name) => encodedPath(name.split("/")))
      const found = [
        ...served.flatMap((file) => {
          const page = /^(.*?)(?:\/_search\/[^/]+)?\/_payload\.json(?:\.\w+)?$/.exec(file)?.[1]
          const names = page === undefined ? [file] : [file, `${page}/index.html`, ...(page ? [`${page}.html`] : [])]
          return names.map((name) => ruleOfFile(name, request))
        }),
        ...[...new Set(served.map((file) => routeOfFile(file) ?? file))].flatMap((address) => [
          files.match(address, request).rule[key],
          address === asked ? route : compiled.match(address, request).rule[key],
        ]),
      ]
      const defined = found.filter((rule) => rule !== undefined)
      const met = (defined.length ? defined : [route]).filter(
        (rule): rule is Exclude<RouteRule[K], false | undefined> => Boolean(rule),
      )
      return {
        files: met.filter((rule, index) => met.findIndex((one) => accessId(one) === accessId(rule)) === index),
        route,
      }
    },
  }
}

/** What a request must show to pass the rule, whatever its realm and the order of its lists. */
function accessId(rule: RouteRule["basicAuth"] | RouteRule["ipRestriction"]): string | undefined {
  if (!rule) return undefined
  return "username" in rule
    ? JSON.stringify([rule.username, rule.password])
    : JSON.stringify([rule.allow?.toSorted(), rule.deny?.toSorted()])
}

/**
 * The pattern whose `basicAuth` or `ipRestriction` a GET of `path` meets, and which of the two; `undefined` when `path` is public.
 * `beside` names a file made of it: where the file has the same rule, from the same pattern or another, it needs no more.
 */
export function accessRuleOf(
  rules: RouteRuleTable,
  caseSensitive: boolean,
): ((path: string, beside?: string) => { pattern: string; key: "basicAuth" | "ipRestriction" } | undefined) & {
  /** The table has no access rule. */
  empty: boolean
  /** An access rule of `rule`, a rule of the table, is not one a GET of the file `beside` must pass too. */
  lacks(rule: RouteRule, beside?: string): boolean
} {
  const keys = (["basicAuth", "ipRestriction"] as const).flatMap((key) => {
    const table: RouteRuleTable = {}
    for (const [pattern, value] of Object.entries(rules)) {
      const found = Array.isArray(value) ? value.find((entry) => entry[key])?.[key] : value[key]
      if (found !== undefined) table[pattern] = { [key]: found }
    }
    const guards = createRouteRules(table, caseSensitive)
    const patterns = Object.entries(table).flatMap(([pattern, rule]) => ((rule as RouteRule)[key] ? [pattern] : []))
    if (!patterns.length) return []
    const access = createAccessRules(table, key, caseSensitive)
    const patternOf = (path: string, id: string): string =>
      guards.match(path).matches.findLast(({ rule }) => rule[key])?.pattern ??
      patterns.find((one) => accessId((table[one] as RouteRule)[key]) === id) ??
      patterns[0]!
    return [{ key, access, patternOf }]
  })
  const ruleOf = (path: string, beside?: string) => {
    for (const { key, access, patternOf } of keys) {
      const { files, route } = access.match(path)
      const met = [...files.map(accessId), accessId(route)].filter((id) => id !== undefined)
      if (!met.length) continue
      const copy = new Set(beside === undefined ? [] : access.match(beside).files.map(accessId))
      if (met.some((id) => !copy.has(id))) return { pattern: patternOf(path, met[0]!), key }
    }
    return undefined
  }
  const lacks = (rule: RouteRule, beside?: string) =>
    keys.some(({ key, access }) => {
      const id = accessId(rule[key])
      if (id === undefined) return false
      return beside === undefined || !access.match(beside).files.some((met) => accessId(met) === id)
    })
  return Object.assign(ruleOf, { empty: !keys.length, lacks })
}

function robotsHeaders(rule: RouteRule) {
  return Object.entries(rule.headers ?? {}).filter(([name]) => name.toLowerCase() === "x-robots-tag")
}

const excludesIndexing = (value: unknown) => typeof value === "string" && NOINDEX.test(value)

/** Whether a rule says `noindex: true` or has an `x-robots-tag` header whose tokens hold `noindex` or `none`. */
export function ruleNoindex(rule: RouteRule): boolean {
  return rule.noindex === true || robotsHeaders(rule).some(([, value]) => excludesIndexing(value))
}

/** The `appLayout`, `scripts` and `noindex` of each pattern without a method that sets one, in the table's order; the server and the client path list both read this. */
export function appRules(rules: RouteRuleTable = {}): Record<string, AppRule> {
  const out: Record<string, AppRule> = {}
  for (const [pattern, value] of Object.entries(rules)) {
    const rule = unconditionalRule(value)
    if (!rule || splitRuleKey(pattern).method !== undefined) continue
    const robots = robotsHeaders(rule)
    if (rule.appLayout === undefined && rule.scripts !== false && rule.noindex === undefined && !robots.length) continue
    out[pattern] = {
      ...(rule.scripts === false ? { scripts: false as const } : {}),
      ...(rule.appLayout === undefined ? {} : { appLayout: rule.appLayout }),
      ...(rule.noindex === undefined ? {} : { noindex: rule.noindex }),
      ...(robots.length
        ? {
            robots: Object.fromEntries(robots.map(([name, value]) => [name, excludesIndexing(value)])),
          }
        : {}),
    }
  }
  return out
}

/** The patterns a `GET` can match whose rule sets `speculation: false` in any entry, which the speculation rules leave out. */
export function speculationOffPatterns(rules: RouteRuleTable = {}): string[] {
  const off = routeRuleKeys(rules).filter(
    ({ method, entries }) =>
      (method === undefined || method === "GET") && entries.some((entry) => entry.speculation === false),
  )
  return [...new Set(off.map(({ pattern }) => pattern))]
}

type CompiledAppRules = WeakMap<Record<string, AppRule>, Array<{ pattern: CompiledPattern; rule: AppRule }>>

const exactAppRules: CompiledAppRules = new WeakMap()
const foldedAppRules: CompiledAppRules = new WeakMap()

/**
 * The `appLayout`, `scripts` and `noindex` of a path (below `app.baseURL`), merged as `match` merges: the most specific pattern's value.
 * The path is segmented by `pathSegments`, as `match` segments it.
 */
export function matchAppRule(
  rules: Record<string, AppRule> | undefined,
  path: string,
  caseSensitive: boolean,
): AppRule {
  if (!rules) return {}
  const compiledRules = caseSensitive ? exactAppRules : foldedAppRules
  let compiled = compiledRules.get(rules)
  if (!compiled) {
    compiled = sortRouteRules(rules as Record<string, RouteRule>).map(([pattern, rule]) => ({
      pattern: compilePattern(pattern, caseSensitive),
      rule: rule as AppRule,
    }))
    compiledRules.set(rules, compiled)
  }
  if (!compiled.length) return {}
  const { decoded } = pathSegments(path)
  const { robots, ...rule } = merge<AppRule>(
    ...compiled
      .filter((entry) => matchesPattern(entry.pattern, decoded))
      .map((entry) => entry.rule)
      .reverse(),
  )
  if (robots && Object.values(robots).some(Boolean)) rule.noindex = true
  return rule
}
