import type { RequestInput } from "../../shared/request-input.ts"
import type { RouteRule } from "../../config/types.ts"
import type { RouteTable } from "../../app/routes.ts"
import type { EventHandler } from "../../server/handler.ts"
import type { LazyServerRoute, ServerRouter } from "../../server/routes.ts"
import { MalformedPathError } from "../../router/index.ts"
import { inputOf, eventInternals, type HamurEvent, type RuntimeInfo } from "../../server/event.ts"
import { variantKey } from "../../server/cache-key.ts"
import {
  appPath,
  cachedHandler,
  cacheSettings,
  invalidateCachedHandler,
  markCacheBypass,
  recordPathInvalidation,
  setAnswerTags,
  type CacheFill,
  type CacheSeed,
} from "../../server/cache.ts"
import { implicitTags } from "../../server/cache-tag.ts"
import { cacheSite } from "../../server/utils.ts"
import { callerOf } from "../../server/telemetry/request-id.ts"
import type { TenantResolver } from "../../server/tenant-source.ts"
import { isrSeconds, ruleCache, type RouteRules } from "../../shared/route-rules.ts"
import { stripBase } from "../../shared/url.ts"
import { cacheTagsOf, isPrerender } from "../../shared/prerender.ts"
import { isServerFunction, runsPerCaller } from "../function.ts"
import type { AccessContext } from "./access.ts"
import type { MaybePromise } from "./compose.ts"
import { notesOf } from "./notes.ts"
import { routeHandler, type ServerFunctionContext } from "./server-function.ts"

/** Presets whose CDN keeps an `isr` answer, so the function keeps no page cache of its own for it. */
export const CDN_ISR = new Set(["vercel", "netlify"])

export type CachedHandler = ReturnType<typeof cachedHandler>

/** What the cache step reads; it adds the cached handlers it makes to `pageCaches` and `routeCaches`. */
export interface CacheContext {
  table: RouteTable
  buildId: Promise<string>
  baseMoved: boolean
  runtime: RuntimeInfo
  cdnTagHeader: string | undefined
  isrSeeds: ((path: string) => Promise<CacheSeed | undefined>) | undefined
  /** One cached page handler per distinct cache setting. */
  pageCaches: Map<string, CachedHandler>
  /** One cached handler per server route file and setting. */
  routeCaches: WeakMap<object, Map<string, CachedHandler>>
  forTenant: (event: HamurEvent) => boolean
  rewriteOf: (event: HamurEvent) => { from: string; to: string } | undefined
  render: (event: HamurEvent, rule: RouteRule, cached: boolean) => Promise<Response>
}

export const siteKey = (event: HamurEvent) => `${cacheSite(event)}${event.url.pathname}${event.url.search}`

export function cacheOptions(rule: RouteRule, request: RequestInput) {
  const cache = ruleCache(rule)
  if (!cache) return undefined
  if (request.headers.get("upgrade")?.toLowerCase() === "websocket") return undefined
  if (request.headers.has("range")) return undefined
  const { profile, ...given } = cache
  const settings = cacheSettings({ ...given, profile })
  const options = { ...given, ...settings, maxAge: settings.maxAge ?? 1 }
  if (request.headers.has("authorization") && !options.varies?.some((name) => name.toLowerCase() === "authorization"))
    return undefined
  return options
}

/**
 * Whether the function keeps the rule's answers itself; an `isr` answer on vercel and netlify is kept by their CDN alone. No CDN keeps
 * one of a path under an access rule, nor on vercel one of a request from outside that came through no prerender function, so the
 * function does.
 */
export function keptInFunction({ runtime }: CacheContext, event: HamurEvent, rule: RouteRule): boolean {
  if (isrSeconds(rule) === undefined || !CDN_ISR.has(runtime.name)) return true
  const { answer } = eventInternals(event)
  return answer.guarded === true || (runtime.name === "vercel" && !answer.keptByPlatform && !callerOf(event.request))
}

/**
 * The build's stored answer of a prerendered `isr` path, for a request without a query that carries none of the headers the
 * rule varies on (a `when` condition's headers among them): the build rendered it with no cookie and no such header.
 */
function seedOf(
  context: CacheContext,
  rule: RouteRule,
): ((fork: HamurEvent) => Promise<CacheSeed | undefined>) | undefined {
  const { isrSeeds, baseMoved, forTenant } = context
  if (!isrSeeds || baseMoved || isrSeconds(rule) === undefined) return undefined
  const { varies = [], allowCookies } = ruleCache(rule) ?? {}
  return async (fork) =>
    forTenant(fork) ||
    fork.url.search ||
    variantKey(fork.context) ||
    varies.some((name) => fork.request.headers.has(name)) ||
    (allowCookies && fork.request.headers.has("cookie"))
      ? undefined
      : isrSeeds(askedPath(context, fork).replace(/(.)\/+$/, "$1"))
}

/**
 * The prerender of an `isr` seed, and an `isr` answer only Netlify's CDN keeps, render on a fill that only
 * gathers tags, so the seed and the answer's tag header carry the tags its reads added; `implicit` gives the
 * answer's `path:`, `route:` and `layout:` tags.
 */
export function withSeedTags(
  context: CacheContext,
  event: HamurEvent,
  run: () => MaybePromise<Response>,
  implicit: () => string[],
): MaybePromise<Response> {
  const collected = cacheTagsOf(inputOf(event))
  const tagged = tagsAnswer(context, event)
  return collected || tagged ? withFillTags(event, run, collected, tagged ? implicit : undefined) : run()
}

/** Vercel reads no headers of an ISR function's answer. */
const tagsAnswer = ({ cdnTagHeader, runtime }: CacheContext, event: HamurEvent): boolean =>
  cdnTagHeader !== undefined && notesOf(event).keptByCdnAlone === true && runtime.name !== "vercel"

/** Whether `withSeedTags` has tags to gather for the request. */
export const collectsTags = (context: CacheContext, event: HamurEvent): boolean =>
  tagsAnswer(context, event) || cacheTagsOf(inputOf(event)) !== undefined

async function withFillTags(
  event: HamurEvent,
  run: () => MaybePromise<Response>,
  collected: string[] | undefined,
  implicit: (() => string[]) | undefined,
): Promise<Response> {
  const fill: CacheFill = { tags: new Map(), start: 0, tagsOnly: true }
  eventInternals(event).cacheFill = fill
  let response: Response
  try {
    response = await run()
  } finally {
    eventInternals(event).cacheFill = undefined
    collected?.push(...fill.tags.keys())
  }
  if (implicit) setAnswerTags(event, [...implicit(), ...fill.tags.keys()])
  return response
}

/** A `GET`/`HEAD` request a caching rule would have taken but `cacheOptions` or the nonce refused answers `BYPASS`. */
export function noteBypass(context: CacheContext, event: HamurEvent, rule: RouteRule, request: RequestInput): void {
  const cache = ruleCache(rule)
  if (
    !cache ||
    isPrerender(request) ||
    !keptInFunction(context, event, rule) ||
    request.headers.get("upgrade")?.toLowerCase() === "websocket"
  )
    return
  markCacheBypass(event, cache.statusHeader)
}

/** `swr` / `cache` / `isr`: one cached page handler per distinct cache setting; `kept` is `keptInFunction`. */
export function pageCache(
  context: CacheContext,
  rule: RouteRule,
  request: RequestInput,
  kept: boolean,
): CachedHandler | undefined {
  const { pageCaches, buildId, rewriteOf, render } = context
  if (isPrerender(request) || !kept) return undefined
  const options = cacheOptions(rule, request)
  if (!options) return undefined
  const seed = seedOf(context, rule)
  const id = JSON.stringify([options, rule.ssr, seed !== undefined])
  let cached = pageCaches.get(id)
  // every page cache shares one storage, so a rule's ssr mode must be part of the key
  const mode = rule.ssr === undefined ? "" : ` ssr:${rule.ssr}`
  if (!cached)
    pageCaches.set(
      id,
      (cached = cachedHandler(
        // rules with equal cache settings share this handler, so the rest of a rule comes from the request
        (event) => render(event, eventInternals(event).routeRule!, true),
        options,
        (fork) => implicitTags(askedPath(context, fork), { route: routeName(context, fork), layouts: true }),
        seed,
        "cache:pages",
        async (event) => {
          const id = await buildId
          const rewrite = rewriteOf(event)
          return `page:${id}:${siteKey(event)}${mode}${rewrite ? ` ${rewrite.from}` : ""}`
        },
      )),
    )
  return cached
}

/** The app path the visitor asked for, before a rewrite, without its query. */
export const askedPath = ({ rewriteOf }: CacheContext, fork: HamurEvent) =>
  rewriteOf(fork)?.from.replace(/\?.*$/s, "") ?? appPath(fork)

export function routeName({ table }: CacheContext, fork: HamurEvent): string | undefined {
  try {
    return table.match(fork.url.pathname)?.chain.at(-1)?.name
  } catch (error) {
    if (error instanceof MalformedPathError) return undefined
    throw error
  }
}

/** A `GET`/`HEAD` server route under a caching rule runs through one cached handler per route file and setting; `kept` is `keptInFunction`. */
export function routeCache(
  context: CacheContext,
  route: LazyServerRoute,
  handler: EventHandler,
  rule: RouteRule,
  request: RequestInput,
  kept: boolean,
): EventHandler {
  const { routeCaches } = context
  if (isPrerender(request) || !kept) return handler
  const options = cacheOptions(rule, request)
  if (!options || route.fn.websocket || route.fn.authorize) return handler
  let byOptions = routeCaches.get(route)
  if (!byOptions) routeCaches.set(route, (byOptions = new Map()))
  const seed = seedOf(context, rule)
  const id = JSON.stringify([options, seed !== undefined])
  let cached = byOptions.get(id)
  if (!cached)
    byOptions.set(
      id,
      (cached = cachedHandler(
        handler,
        options,
        (fork) => implicitTags(askedPath(context, fork), { layouts: true }),
        seed,
      )),
    )
  return cached
}

/** A route whose middleware identifies every caller runs on each request, as one with `authorize` does. */
export async function answersPerCaller(route: LazyServerRoute): Promise<boolean> {
  if (!route.fn.middleware) return false
  try {
    const { default: fn } = await route.handler()
    return isServerFunction(fn) && (await runsPerCaller(fn))
  } catch {
    // the handler reports a module that does not load when it runs
    return false
  }
}

export interface InvalidateContext {
  baseURL: string
  /** The app's tenants, once it resolved its site. */
  readonly tenants: TenantResolver | undefined
  serverRouter: ServerRouter
  rules: RouteRules
  accessRule: AccessContext["accessRule"]
  cacheContext: CacheContext
  serverFunctionContext: ServerFunctionContext
}

/** Drops the page and server-route entries the route rules cached for `url`, and keeps a build's answer of it not stored yet from being stored; true when a `memory` mount was reached, and `remote` reaches only those. */
export async function invalidateRoutes(context: InvalidateContext, url: URL, remote: boolean): Promise<boolean> {
  const { baseURL, serverRouter, rules, accessRule, cacheContext, serverFunctionContext, tenants } = context
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined) return false
  const request = new Request(url)
  const caches = new Set<CachedHandler>()
  let seeded = false
  let match
  try {
    match = serverRouter.match(url.pathname, "GET")
  } catch (error) {
    if (!(error instanceof MalformedPathError)) throw error
  }
  const { name } = cacheContext.runtime
  const everyIsr = !CDN_ISR.has(name) || name === "vercel" || accessRule(path) !== undefined
  for (const rule of rules.variants(path)) {
    const kept = everyIsr || isrSeconds(rule) === undefined
    const page = pageCache(cacheContext, rule, request, kept)
    if (!page) continue
    caches.add(page)
    seeded ||= seedOf(cacheContext, rule) !== undefined
    if (!match) continue
    const cached = routeCache(
      cacheContext,
      match.route,
      routeHandler(serverFunctionContext, match.route),
      rule,
      request,
      kept,
    )
    if ("invalidate" in cached) caches.add(cached as CachedHandler)
  }
  // before the entries go, so a request that misses because of it finds the record
  const recorded = seeded && (await recordPathInvalidation(path, remote))
  const cleared = await Promise.all(
    [...caches].map((cache) => invalidateCachedHandler(cache, url.href, remote, tenants)),
  )
  return recorded || cleared.some(Boolean)
}
