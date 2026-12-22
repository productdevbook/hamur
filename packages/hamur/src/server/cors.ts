import { useLogger, type HamurEvent } from "./event.ts"
import { corsPlan, type CorsOptions, type CorsPlan } from "../shared/cors-plan.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { HAMUR_W2005 } from "../shared/diagnostics/texts/server.ts"

const TOKEN_LIST = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+(\s*,\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+)*$/

function addVary(headers: Headers, name: string): void {
  const current = headers.get("vary")
  if (!current) return headers.set("vary", name)
  const names = current.split(",").map((part) => part.trim().toLowerCase())
  if (!names.includes("*") && !names.includes(name.toLowerCase())) headers.set("vary", `${current}, ${name}`)
}

/** A preflight is `OPTIONS` with `Origin` and `Access-Control-Request-Method`. */
export function isCorsPreflight(event: HamurEvent): boolean {
  return (
    event.method === "OPTIONS" &&
    event.request.headers.has("origin") &&
    event.request.headers.has("access-control-request-method")
  )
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
  if (status !== 204) headers.set("content-length", "0")
  return new Response(null, { status, headers })
}

/** The CORS headers on an event's response, carried over to an error response that replaces it. */
export function corsHeaders(headers: Headers): Array<[string, string]> {
  return [...headers].filter(([name]) => name.startsWith("access-control-") || name === "vary")
}
