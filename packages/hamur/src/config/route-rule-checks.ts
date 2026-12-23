import { cacheTagProblem } from "../server/cache-tag.ts"
import { cookieVaryConflict, isCacheBase, isCookieAllowList, isQueryAllowList } from "../server/cache-key.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { corsPlan, type CorsOptions } from "../shared/cors-plan.ts"
import { realmProblem, isTimeout, rateLimitProblems } from "../shared/rule-values.ts"
import { ipRestrictionPlan, type IPRestrictionOptions } from "../shared/ip-ranges.ts"
import type { RouteRuleCache } from "../shared/route-rules.ts"
import { checkBoolean, HEADER_NAME, isObject, isSecretOption, show, unknownKeys } from "./checks.ts"
import { unknownProfile, type ROUTE_RULE_KEYS, type RuleScope } from "./schema.ts"

const bareText = (error: unknown): string => (error instanceof DiagnosticError ? error.text : (error as Error).message)

const CACHE_KEYS = Object.keys({
  maxAge: true,
  swr: true,
  staleMaxAge: true,
  varies: true,
  allowQuery: true,
  allowCookies: true,
  maxResolveTime: true,
  tags: true,
  profile: true,
  staleIfError: true,
  maxEntrySize: true,
  streamFill: true,
  statusHeader: true,
  base: true,
} satisfies Record<keyof RouteRuleCache, true>)

const CORS_KEYS = Object.keys({
  origin: true,
  methods: true,
  headers: true,
  credentials: true,
  maxAge: true,
  exposeHeaders: true,
  preflight: true,
} satisfies Record<keyof CorsOptions, true>)

/** A route rule check that needs server code, so the declaration in `schema.ts` stays out of client bundles. */
type RuleCheck = (value: unknown, path: string, problems: string[], scope: RuleScope) => void

function cacheRuleProblems(cache: Record<string, unknown>, path: string, scope: RuleScope, problems: string[]): void {
  unknownKeys(path, cache, CACHE_KEYS, problems)
  if (cache.profile !== undefined) {
    if (typeof cache.profile !== "string")
      problems.push(`${path}.profile must be a profile name (got ${show(cache.profile)})`)
    else unknownProfile(`${path}.profile`, cache.profile, scope, problems)
  }
  const { maxResolveTime, staleIfError, maxEntrySize, statusHeader, base, allowQuery, allowCookies, varies, tags } =
    cache
  if (maxResolveTime !== undefined && !(typeof maxResolveTime === "number" && maxResolveTime >= 0))
    problems.push(`${path}.maxResolveTime must be a number of seconds, 0 or Infinity (got ${show(maxResolveTime)})`)
  if (
    staleIfError !== undefined &&
    !(typeof staleIfError === "number" && Number.isFinite(staleIfError) && staleIfError >= 0)
  )
    problems.push(`${path}.staleIfError must be a non-negative number of seconds (got ${show(staleIfError)})`)
  if (
    maxEntrySize !== undefined &&
    !(typeof maxEntrySize === "number" && Number.isSafeInteger(maxEntrySize) && maxEntrySize > 0)
  )
    problems.push(`${path}.maxEntrySize must be a positive integer of bytes (got ${show(maxEntrySize)})`)
  checkBoolean(`${path}.streamFill`, cache.streamFill, problems)
  if (
    statusHeader !== undefined &&
    typeof statusHeader !== "boolean" &&
    !(typeof statusHeader === "string" && HEADER_NAME.test(statusHeader))
  )
    problems.push(`${path}.statusHeader must be true, false or a header name (got ${show(statusHeader)})`)
  if (base !== undefined && !isCacheBase(base))
    problems.push(`${path}.base must be a mount name or a non-empty array of distinct mount names (got ${show(base)})`)
  if (allowQuery !== undefined && !isQueryAllowList(allowQuery))
    problems.push(`${path}.allowQuery must be true or an array of query names`)
  if (allowCookies !== undefined && !isCookieAllowList(allowCookies))
    problems.push(`${path}.allowCookies must be an array of cookie names`)
  else if (cookieVaryConflict(allowCookies, varies))
    problems.push(`${path}: allowCookies and varies: ["cookie"] cannot be set together`)
  if (tags !== undefined && !Array.isArray(tags))
    problems.push(`${path}.tags must be an array of tags (got ${show(tags)})`)
  else if (Array.isArray(tags)) {
    for (const tag of tags) {
      const problem = cacheTagProblem(tag, false)
      if (problem) problems.push(`${path}.tags: ${problem}`)
    }
  }
}

function basicAuthProblems(path: string, basicAuth: unknown, problems: string[]): void {
  const shape = `${path} must be false or { username: string, password: string | env("NAME"), realm?: string } (got ${show(basicAuth)})`
  if (!isObject(basicAuth)) return void problems.push(shape)
  const { username, password, realm } = basicAuth
  const valid = typeof username === "string" && username !== "" && isSecretOption(password)
  const keys = Object.keys(basicAuth).every((name) => ["username", "password", "realm"].includes(name))
  if (!valid || !keys) return void problems.push(shape)
  const problem = realm === undefined ? undefined : realmProblem(realm)
  if (problem) problems.push(`${path}.realm ${problem}`)
  if (username.includes(":")) problems.push(`${path}.username must not contain ":"`)
}

function rateLimitRuleProblems(path: string, rateLimit: unknown, problems: string[]): void {
  if (!isObject(rateLimit) || !Object.keys(rateLimit).every((name) => ["limit", "window", "key"].includes(name)))
    return void problems.push(
      `${path} must be false or { limit: number, window: number, key?: "ip" | "fingerprint" } (got ${show(rateLimit)})`,
    )
  for (const [field, problem] of rateLimitProblems(rateLimit))
    problems.push(`${path}.${field} ${problem} (got ${show(rateLimit[field])})`)
  if (rateLimit.key !== undefined && rateLimit.key !== "ip" && rateLimit.key !== "fingerprint")
    problems.push(`${path}.key must be "ip" or "fingerprint" (got ${show(rateLimit.key)})`)
}

/** The step's checks at load, each message under the rule's path. */
function ipRestrictionRuleProblems(path: string, ipRestriction: unknown, problems: string[]): void {
  if (!isObject(ipRestriction) || !Object.keys(ipRestriction).every((name) => name === "allow" || name === "deny"))
    return void problems.push(
      `${path} must be false or { allow?: string[], deny?: string[] } (got ${show(ipRestriction)})`,
    )
  try {
    ipRestrictionPlan(ipRestriction as IPRestrictionOptions)
  } catch (error) {
    problems.push(`${path.slice(0, -".ipRestriction".length)}.${bareText(error)}`)
  }
}

/** A rule's `cors` passes the same checks as `handleCors`, at load instead of on each request. */
export function corsRuleProblems(path: string, cors: unknown): string[] {
  if (typeof cors === "boolean") return []
  if (!isObject(cors)) return [`${path} must be a boolean or CORS options (got ${show(cors)})`]
  if (typeof cors.origin === "function")
    return [`${path}.origin cannot be a function in a route rule; list origins or RegExps`]
  const unknown: string[] = []
  unknownKeys(path, cors, CORS_KEYS, unknown)
  if (unknown.length) return unknown
  try {
    corsPlan(cors as CorsOptions)
    return []
  } catch (error) {
    return [`${path}: ${bareText(error).replace(/^handleCors: /, "")}`]
  }
}

/** The checks of the `ROUTE_RULE_KEYS` rows that read server code, by key; each runs after its row's own check. */
export const ROUTE_RULE_CHECKS: { readonly [K in keyof typeof ROUTE_RULE_KEYS]?: RuleCheck } = {
  cache(value, path, problems, scope) {
    if (isObject(value)) cacheRuleProblems(value, path, scope, problems)
    else unknownProfile(path, value, scope, problems)
  },
  basicAuth(value, path, problems) {
    if (value !== false) basicAuthProblems(path, value, problems)
  },
  rateLimit(value, path, problems) {
    if (value !== false) rateLimitRuleProblems(path, value, problems)
  },
  ipRestriction(value, path, problems) {
    if (value !== false) ipRestrictionRuleProblems(path, value, problems)
  },
  timeout(value, path, problems) {
    if (!isTimeout(value))
      problems.push(`${path} must be a number of seconds above 0 and at most 86400 (got ${show(value)})`)
  },
  cors: (value, path, problems) => void problems.push(...corsRuleProblems(path, value)),
}
