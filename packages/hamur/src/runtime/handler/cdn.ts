import type { RequestInput } from "../../shared/request-input.ts"
import type { RouteRule } from "../../config/types.ts"
import type { Logger } from "../../log/logger.ts"
import { eventInternals, type HamurEvent, type RuntimeInfo } from "../../server/event.ts"
import { cacheVariantOf } from "../../server/cache-key.ts"
import {
  answerLife,
  answerRescued,
  answerSendControl,
  answeredByCache,
  answeredNotModified,
  answerTags,
  answerWasChecked,
  appPath,
  calledNoStore,
  type CacheLife,
} from "../../server/cache.ts"
import { isDraftRequest } from "../../server/draft.ts"
import { cdnTagValue, tenantCdnTag } from "../../server/cache-tag.ts"
import { cdnMixesHosts, requestTenant } from "../../server/utils.ts"
import { sessionHeaderUse } from "../../server/session.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2024 } from "../../shared/diagnostics/server/HAMUR_W2024.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { isrSeconds } from "../../shared/route-rules.ts"
import { cacheOptions, CDN_ISR } from "./cache.ts"
import { notesOf } from "./notes.ts"

/** What the CDN headers of an answer read; the step adds the routes whose tags it cut to `cutTagRoutes`. */
export interface CdnContext {
  runtime: RuntimeInfo
  cdnCacheHeader: string | undefined
  cdnTagHeader: string | undefined
  /** The routes whose cut cache tags were warned about, once each. */
  cutTagRoutes: Set<string>
  log: { hamur: Pick<Logger, "warn"> }
  withHeaders: (response: Response, added: Array<[string, string | false]>) => Response
  routeOf: (request: Request) => string | undefined
}

/** The options of a cached handler with `sendCacheControl` that answered, for the same writer a rule uses. */
function sentControl(event: HamurEvent, request: RequestInput) {
  return request.headers.get("upgrade")?.toLowerCase() === "websocket" ? undefined : answerSendControl(event)
}

/**
 * A CDN answers without the check, so a checked answer it could keep is personal: one under an `isr` it can hold, whichever function
 * answered, or one a cache entry gave after the request's middleware ran a check.
 */
function keptFromCdn({ runtime }: CdnContext, event: HamurEvent): boolean {
  if (!answerWasChecked(event)) return false
  if (notesOf(event).keptByCdnAlone || answeredByCache(event) || answerTags(event) !== undefined) return true
  const { routeRule } = eventInternals(event)
  return (
    CDN_ISR.has(runtime.name) &&
    routeRule !== undefined &&
    isrSeconds(routeRule) !== undefined &&
    (event.method === "GET" || event.method === "HEAD")
  )
}

const FOR_ONE = /(^|[\s,])(private|no-store)\s*(?=,|$)/i
const ASKS_FIRST = /(^|[\s,])no-cache\s*(?=,|$)/i

/**
 * Whether the request met an access rule and a header of `response` lets a shared cache answer the next visitor with it, whoever wrote
 * that header. An answer without one, a `private` one and a `no-cache` one, which a cache may not give out unasked, do not.
 */
export function sharedPastRule({ cdnCacheHeader }: CdnContext, { headers }: Response, event: HamurEvent): boolean {
  if (!eventInternals(event).answer.guarded) return false
  const names = ["cache-control", ...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader] : [])]
  const shares = names.some((name) => {
    const value = headers.get(name)
    return (
      value !== null && value.trim() !== "" && !FOR_ONE.test(value) && !(ASKS_FIRST.test(value) && !SHARED.test(value))
    )
  })
  return shares || (!headers.has("cache-control") && Date.parse(headers.get("expires") ?? "") > Date.now())
}

/** Whether a cache outside the app may keep the answer. Asked before the headers of a platform's cache are set, and once more before the answer goes out. */
export const cdnMayKeep = (context: CdnContext, response: Response, event: HamurEvent): boolean =>
  !isDraftRequest(event) &&
  !calledNoStore(event) &&
  !keptFromCdn(context, event) &&
  !sharedPastRule(context, response, event)

/**
 * `Cache-Control: public, s-maxage=…` for a cached 2xx answer that sets no cookie and has no `cache-control` of its own; `private` where
 * a CDN may mix the hosts of an app with tenants. No entry holds a cookie, so one on the answer of a cache was set for this visitor
 * outside it, by middleware or a session: that answer is `private, no-store`, whatever the cache or its entry said.
 */
export function cdnCacheControl(
  context: CdnContext,
  response: Response,
  event: HamurEvent,
  request: RequestInput,
  rule: RouteRule,
): Response {
  const { runtime, cdnCacheHeader, withHeaders } = context
  if (answerTags(event) !== undefined && response.headers.has("set-cookie"))
    return withHeaders(response, [
      ["cache-control", "private, no-store"],
      ...[...CDN_CACHE_HEADERS, ...(cdnCacheHeader ? [cdnCacheHeader] : [])].map((name): [string, false] => [
        name,
        false,
      ]),
    ])
  const { pageAsk, keptByCdnAlone: cdnOnly } = notesOf(event)
  // a renderPage answer may hold the caller's context, so no shared cache may keep it
  if (pageAsk || !cdnMayKeep(context, response, event)) return response
  if (!cdnOnly && !answeredByCache(event)) return response
  if (request.method !== "GET" && request.method !== "HEAD") return response
  const options = cacheOptions(rule, request) ?? sentControl(event, request)
  if (!options || request.headers.has("authorization")) return response
  if (response.status !== 304 || !answeredNotModified(event)) {
    if (response.status < 200 || response.status > 299 || response.status === 206) return response
  }
  if (
    response.headers.has("set-cookie") ||
    response.headers.has("cache-control") ||
    sessionHeaderUse(event).sent.length
  )
    return response
  if (/^\s*text\/event-stream/i.test(response.headers.get("content-type") ?? "")) return response
  // A CDN cannot see the key part a cacheVariant adds, and some ignore Vary on HTML
  if (cacheVariantOf(event.context) !== undefined) return withHeaders(response, [["cache-control", "private"]])
  const added: Array<[string, string]> = []
  if (cdnOnly && runtime.name === "netlify") {
    added.push(
      ["cache-control", "public, max-age=0, must-revalidate"],
      [
        cdnCacheHeader ?? "netlify-cdn-cache-control",
        `public, durable, s-maxage=${options.maxAge}, stale-while-revalidate=31536000`,
      ],
    )
  } else if (!cdnOnly && runtime.name === "vercel" && isrSeconds(rule) !== undefined) {
    // no revalidatePath ends a life the CDN was given, so the function's own cache alone keeps it
    added.push(["cache-control", "public, max-age=0, must-revalidate"])
  } else {
    const swr = options.swr ?? true
    const life: CacheLife | undefined = answerLife(event)
    const clientMaxAge = life ? life[2] : options.clientMaxAge
    const staleMaxAge = life?.[1] ?? options.staleMaxAge ?? 31536000
    const rescued = answerRescued(event)
    const shared = !cdnMixesHosts(event)
    const value = `public, ${clientMaxAge === null || clientMaxAge === undefined ? "" : `max-age=${rescued ? 0 : clientMaxAge}, `}s-maxage=${rescued ? 0 : (life?.[0] ?? options.maxAge)}${swr ? `, stale-while-revalidate=${staleMaxAge}` : ""}${options.staleIfError === undefined ? "" : `, stale-if-error=${options.staleIfError}`}`
    added.push([
      "cache-control",
      shared ? value : `private, max-age=${rescued ? 0 : (clientMaxAge ?? 0)}, must-revalidate`,
    ])
    if (cdnCacheHeader && shared) added.push([cdnCacheHeader, value])
  }
  const { varies, allowCookies } = options as { varies?: string[]; allowCookies?: string[] }
  const vary = [...(varies ?? []), ...(allowCookies ? ["Cookie"] : [])]
  if (vary.length) {
    const existing = response.headers.get("vary")
    added.push(["vary", [...(existing ? [existing] : []), ...vary].join(", ")])
  }
  return withHeaders(response, added)
}

const PRIVATE = /(^|[\s,])(private|no-store)([\s,=]|$)/i
const SHARED = /(^|[\s,])(public|s-maxage|max-age)([\s,=]|$)/i
const NO_STORE = /(^|[\s,])no-store([\s,=]|$)/i

/** The most specific cache header the CDN finds on `response` (RFC 9213 §2.2): the host's own, then those every CDN reads. */
function cdnControl({ runtime, cdnCacheHeader }: CdnContext, response: Response): string {
  const { headers } = response
  const own = cdnCacheHeader ?? CDN_CACHE_HEADERS.find((name) => name.startsWith(`${runtime.name}-`))
  return (own && headers.get(own)) ?? headers.get("cdn-cache-control") ?? headers.get("cache-control") ?? ""
}

/** Whether the headers of `response` let a shared cache keep it, or a browser use it again, by a life they name or one guessed from `Last-Modified` (RFC 9111 §4.2). */
export function isStorable(context: CdnContext, response: Response): boolean {
  const { headers } = response
  const shared = cdnControl(context, response)
  if (!PRIVATE.test(shared) && SHARED.test(shared)) return true
  const control = headers.get("cache-control") ?? ""
  if (NO_STORE.test(control)) return false
  return SHARED.test(control) || headers.has("last-modified") || Date.parse(headers.get("expires") ?? "") > Date.now()
}

/**
 * The CDN tag header: the tags of the cache entry that answered, unless it is `private` or `no-store` to the CDN, and before them the
 * tenant's own tag on each answer of a tenant the CDN may keep, whoever set its cache headers.
 */
export function withCdnTags(context: CdnContext, response: Response, event: HamurEvent, request: Request): Response {
  const { runtime, cdnTagHeader, cutTagRoutes, log, withHeaders, routeOf } = context
  if (!cdnTagHeader) return response
  const tenant = requestTenant(event)?.tenant
  const control = cdnControl(context, response)
  const barred = PRIVATE.test(control)
  const own = tenant !== undefined && !barred && SHARED.test(control) ? [tenantCdnTag(tenant)] : []
  let tags = barred ? [] : [...(answerTags(event) ?? [])]
  if (!tags.length) {
    if (!own.length) return response
    const set = response.headers.get(cdnTagHeader) ?? ""
    tags = set
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
  }
  const { value, cut, limit } = cdnTagValue([...own, ...tags], runtime.name)
  if (cut) {
    const route = routeOf(request) ?? appPath(event)
    if (!cutTagRoutes.has(route)) {
      cutTagRoutes.add(route)
      log.hamur.warn(
        diagnostic(HAMUR_W2024, { path: appPath(event), runtime: runtime.name, limit: String(limit), cut }),
      )
    }
  }
  return value ? withHeaders(response, [[cdnTagHeader, value]]) : response
}
