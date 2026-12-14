import { useLogger, type HamurEvent } from "./event.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2311 } from "../shared/diagnostics/server/HAMUR_E2311.ts"
import { HAMUR_E2313 } from "../shared/diagnostics/server/HAMUR_E2313.ts"
import { HAMUR_E2314 } from "../shared/diagnostics/server/HAMUR_E2314.ts"
import { HAMUR_E2315 } from "../shared/diagnostics/server/HAMUR_E2315.ts"
import { HAMUR_W2005 } from "../shared/diagnostics/server/HAMUR_W2005.ts"

export interface CorsOptions {
  /**
   * `"*"` (default), one origin, a list, or a function given the request's `Origin`. `"null"` matches only when listed.
   * A `RegExp` is tested against the serialized request origin and must be anchored with `^` and `$`, without the `g` or `y` flag.
   */
  origin?: "*" | string | RegExp | Array<string | RegExp> | ((origin: string) => boolean)
  /** Allowed methods for preflight (default `GET, HEAD, PUT, PATCH, POST, DELETE`). */
  methods?: string[]
  /** Allowed request headers for preflight; by default the requested ones are echoed. */
  headers?: string[]
  credentials?: boolean
  /** Seconds a preflight answer may be cached. */
  maxAge?: number
  /** Response headers a page may read, as `access-control-expose-headers` on answers that are not a preflight. */
  exposeHeaders?: string[]
  /** A preflight answer's status (default `204`). */
  preflight?: { status?: 200 | 204 }
}

const DEFAULT_METHODS = ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"]
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const TOKEN_LIST = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+(\s*,\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+)*$/

/** The serialized origin of `value`, or `undefined` when it is not an `http(s)` origin with nothing after it. */
function serializedOrigin(value: string): string | undefined {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined
  return url.origin
}

type Matcher = (origin: string) => string | undefined

/** True when `source` starts with `^`, ends with an unescaped `$` and has no `|` outside a group or class. */
function anchored(source: string): boolean {
  if (!source.startsWith("^") || !source.endsWith("$")) return false
  let depth = 0
  let inClass = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === "\\") {
      if (i === source.length - 2) return false
      i++
    } else if (inClass) inClass = char !== "]"
    else if (char === "[") inClass = true
    else if (char === "(") depth++
    else if (char === ")") depth--
    else if (char === "|" && depth === 0) return false
  }
  return true
}

function patternProblem(pattern: RegExp): string | undefined {
  if (pattern.unicodeSets) return `origin ${pattern} must not use the v flag`
  if (!anchored(pattern.source)) return `origin ${pattern} must start with ^ and end with $`
  if (pattern.global || pattern.sticky) return `origin ${pattern} must not use the g or y flag`
  return undefined
}

function matcher(origin: CorsOptions["origin"], credentials: boolean): { match: Matcher | "*"; loose: RegExp[] } {
  if (origin === undefined || origin === "*") {
    if (credentials) throw new DiagnosticError(HAMUR_E2311, {})
    return { match: "*", loose: [] }
  }
  if (typeof origin === "function") return { match: (value) => (origin(value) === true ? value : undefined), loose: [] }
  const list = Array.isArray(origin) ? origin : [origin]
  const allowed = new Set<string>()
  const patterns: RegExp[] = []
  for (const entry of list) {
    if (entry instanceof RegExp) {
      const problem = patternProblem(entry)
      if (problem) throw new DiagnosticError("HAMUR_E2312", `handleCors: ${problem}`)
      patterns.push(entry)
      continue
    }
    if (entry === "null") {
      allowed.add("null")
      continue
    }
    const normalized = typeof entry === "string" && entry !== "*" ? serializedOrigin(entry) : undefined
    if (!normalized)
      throw new DiagnosticError(
        "HAMUR_E2312",
        `handleCors: ${JSON.stringify(entry)} is not an origin like "https://example.com"`,
      )
    allowed.add(normalized)
  }
  const match: Matcher = (value) => {
    if (value === "null") return allowed.has("null") ? "null" : undefined
    const normalized = serializedOrigin(value)
    if (!normalized || normalized !== value.toLowerCase()) return undefined
    return allowed.has(normalized) || patterns.some((pattern) => pattern.test(normalized)) ? normalized : undefined
  }
  return { match, loose: credentials ? patterns.filter((pattern) => !pattern.source.startsWith("^https:")) : [] }
}

function addVary(headers: Headers, name: string): void {
  const current = headers.get("vary")
  if (!current) return headers.set("vary", name)
  const names = current.split(",").map((part) => part.trim().toLowerCase())
  if (!names.includes("*") && !names.includes(name.toLowerCase())) headers.set("vary", `${current}, ${name}`)
}

function tokens(values: string[], what: string): string {
  for (const value of values)
    if (typeof value !== "string" || !TOKEN.test(value))
      throw new DiagnosticError(HAMUR_E2313, { what, value: String(JSON.stringify(value)) })
  return values.join(", ")
}

/** A preflight is `OPTIONS` with `Origin` and `Access-Control-Request-Method`. */
export function isCorsPreflight(event: HamurEvent): boolean {
  return (
    event.method === "OPTIONS" &&
    event.request.headers.has("origin") &&
    event.request.headers.has("access-control-request-method")
  )
}

export interface CorsPlan {
  match: Matcher | "*"
  credentials: boolean
  methods: string
  allowHeaders?: string
  maxAge?: number
  expose?: string
  status: 200 | 204
  /** With `credentials`, the RegExp origins that do not start with `^https:`. */
  loose: RegExp[]
}

/** Checks every option and resolves it; each wrong one throws a `DiagnosticError` of `handleCors: …`. Config validation runs it on a rule's `cors`. */
export function corsPlan(options: CorsOptions = {}): CorsPlan {
  const credentials = options.credentials === true
  const { match, loose } = matcher(options.origin, credentials)
  const methods = tokens(options.methods ?? DEFAULT_METHODS, "method")
  const allowHeaders = options.headers === undefined ? undefined : tokens(options.headers, "header")
  const { maxAge } = options
  if (maxAge !== undefined && (!Number.isInteger(maxAge) || maxAge < 0)) throw new DiagnosticError(HAMUR_E2314, {})
  const expose = options.exposeHeaders === undefined ? undefined : tokens(options.exposeHeaders, "exposed header")
  const status = options.preflight?.status ?? 204
  if (status !== 200 && status !== 204) throw new DiagnosticError(HAMUR_E2315, {})
  return { match, credentials, methods, allowHeaders, maxAge, expose, status, loose }
}

const warned = new WeakSet<CorsOptions>()

/**
 * CORS for one request. A preflight (`OPTIONS` with `Origin` and `Access-Control-Request-Method`) gets a
 * `204` (or `preflight.status`) response to return; any other request gets its CORS headers on `event.response` and `undefined`.
 */
export function handleCors(event: HamurEvent, options: CorsOptions = {}): Response | undefined {
  const plan = corsPlan(options)
  if (plan.loose.length && !warned.has(options)) {
    warned.add(options)
    const log = useLogger(event).child({ name: "hamur" })
    for (const pattern of plan.loose)
      log.warn(diagnostic(HAMUR_W2005, { place: "handleCors", pattern: String(pattern) }))
  }
  return answerCors(event, plan)
}

/** `handleCors` for a plan already checked; the route rule's, whose warning came at load. */
export function answerCors(
  event: HamurEvent,
  { match, credentials, methods, allowHeaders, maxAge, expose, status }: CorsPlan,
): Response | undefined {
  const { headers: request } = event.request
  const origin = request.get("origin")
  const preflight = isCorsPreflight(event)
  const headers = preflight ? new Headers() : event.response.headers

  if (match !== "*") addVary(headers, "Origin")
  const allowed = origin === null ? undefined : match === "*" ? "*" : match(origin)
  if (allowed !== undefined) {
    headers.set("access-control-allow-origin", allowed)
    if (credentials) headers.set("access-control-allow-credentials", "true")
  }
  if (!preflight) {
    if (allowed !== undefined && expose) headers.set("access-control-expose-headers", expose)
    return undefined
  }

  if (allowed !== undefined) {
    headers.set("access-control-allow-methods", methods)
    const requested = request.get("access-control-request-headers")?.trim()
    const echoed = allowHeaders ?? (requested && TOKEN_LIST.test(requested) ? requested : undefined)
    if (echoed) headers.set("access-control-allow-headers", echoed)
    if (allowHeaders === undefined) addVary(headers, "Access-Control-Request-Headers")
    if (maxAge !== undefined) headers.set("access-control-max-age", String(maxAge))
  }
  headers.set("content-length", "0")
  return new Response(null, { status, headers })
}

/** The CORS headers on an event's response, carried over to an error response that replaces it. */
export function corsHeaders(headers: Headers): Array<[string, string]> {
  return [...headers].filter(([name]) => name.startsWith("access-control-") || name === "vary")
}
