import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2448, HAMUR_E2449 } from "../shared/diagnostics/texts/server.ts"
import { createError } from "../app/error.ts"
import { toRecord } from "../shared/entries.ts"
import { checkedStatus } from "../shared/status.ts"
import { appTarget, isExternal, locationHeaders } from "../shared/url.ts"
import { isPrerender } from "../shared/prerender.ts"
import { withOrigin } from "../shared/public-url.ts"
import { inputTextHash } from "../shared/function-hash.ts"
import { BASE_TENANT, tenantOfConfig, type SiteConfig } from "../shared/site.ts"
import { validated, type Validate, type ValueCheck } from "./body.ts"
import { inputOf, eventInternals, writableHeaders, type RequestIPOptions, type HamurEvent } from "./event.ts"
import { assertStaticRead, requestHeaders } from "./static-guard.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"

/** Query parameters as own properties, so `__proto__`, `constructor` or `toString` are plain data. */
export function getQuery(event: HamurEvent): Record<string, string | string[]> {
  return toRecord(event.url.searchParams)
}

/** `validate` is a Standard Schema or a function, as for `readValidatedBody`. */
export function getValidatedQuery<T>(event: HamurEvent, validate: StandardSchemaV1<unknown, T>): Promise<T>
export function getValidatedQuery(event: HamurEvent, validate: ValueCheck): Promise<unknown>
export function getValidatedQuery<T>(event: HamurEvent, validate: (value: unknown) => T | Promise<T>): Promise<T>
export function getValidatedQuery(event: HamurEvent, validate: Validate): Promise<unknown> {
  return validated(getQuery(event), validate, event)
}

export function getRouterParams(event: HamurEvent): Record<string, string | string[]> {
  return event.params
}

export function getRouterParam(event: HamurEvent, name: string): string | string[] | undefined {
  return event.params[name]
}

export function getRequestHeader(event: HamurEvent, name: string): string | undefined {
  assertStaticRead(event, `the header ${JSON.stringify(name)}`)
  return requestHeaders(inputOf(event)).get(name) ?? undefined
}

/** All request headers by lower-case name; repeated values are joined by `, `. */
export function getRequestHeaders(event: HamurEvent): Record<string, string> {
  assertStaticRead(event, "the request headers")
  return Object.fromEntries(requestHeaders(event.request))
}

/** Response headers; values with CR, LF or NUL throw (Fetch `Headers` validation). */
export function setHeader(event: HamurEvent, name: string, value: string | number): void {
  writableHeaders(event).set(name, String(value))
}

export function setHeaders(event: HamurEvent, headers: Record<string, string | number>): void {
  for (const [name, value] of Object.entries(headers)) setHeader(event, name, value)
}

export function appendHeader(event: HamurEvent, name: string, value: string | number): void {
  writableHeaders(event).append(name, String(value))
}

export function setResponseStatus(event: HamurEvent, code: number, text?: string): void {
  const { status, statusText } = checkedStatus(code, text)
  event.response.status = status
  event.response.statusText = statusText
}

/**
 * Returned from a handler; headers set on the event are merged in like for any `Response`. `to` goes through
 * `appTarget`, and a target whose origin differs from the request's needs `{ external: true }`.
 */
export function sendRedirect(
  event: HamurEvent,
  to: string,
  options: number | { status?: number; external?: boolean } = 302,
): Response {
  const { status = 302, external = false } = typeof options === "number" ? { status: options } : options
  if (!Number.isInteger(status) || status < 300 || status > 399) throw new DiagnosticError(HAMUR_E2448, { status })
  const target = appTarget(to, external)
  if (!external && isExternal(target, getRequestURL(event).origin)) {
    event.log
      .child({ name: "hamur" })
      .error(`Refused a redirect to another origin without { external: true }: ${JSON.stringify(target)}`)
    throw createError({
      status: 500,
      message: "Redirect to another origin needs sendRedirect(event, to, { external: true })",
    })
  }
  return new Response(null, { status, headers: locationHeaders(target) })
}

const firstEntry = (value: string | null) => value?.split(",")[0]!.trim() || undefined

/**
 * The address the preset reports; with `xForwardedFor`, the `x-forwarded-for` entry `trustedHops` places from the end
 * (1 = the last, what the nearest proxy saw; the first entry when the header has fewer) when present.
 * Without options, `server.requestIP` decides.
 */
export function getRequestIP(event: HamurEvent, options?: RequestIPOptions): string | undefined {
  assertStaticRead(event, "the client address")
  options ??= eventInternals(event).settings.requestIP ?? {}
  const { trustedHops = 1 } = options
  if (!Number.isInteger(trustedHops) || trustedHops < 1 || trustedHops > 10) throw new DiagnosticError(HAMUR_E2449, {})
  if (options.xForwardedFor) {
    const entries = (requestHeaders(inputOf(event)).get("x-forwarded-for") ?? "")
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean)
    const forwarded = entries[Math.max(entries.length - trustedHops, 0)]
    if (forwarded) return forwarded
  }
  return eventInternals(event).address
}

/** A copy of the URLs of the app's global CSS; `[]` for an event the app handler did not create. */
export function useGlobalCss(event: HamurEvent): string[] {
  return [...(eventInternals(event).settings.globalCss?.() ?? [])]
}

const HOST = /^[A-Za-z0-9._-]+(:\d{1,5})?$|^\[[0-9A-Fa-f:.]+\](:\d{1,5})?$/

/** An exact hostname, or a leading `.` for the name and every subdomain; case and port ignored. */
function listedHost(host: string, allowed: string[] | true | undefined): boolean {
  if (allowed === undefined || allowed === true) return true
  const name = host
    .toLowerCase()
    .replace(/:\d+$/, "")
    .replace(/^\[(.*)\]$/, "$1")
  return allowed.some((entry) => {
    const listed = entry.toLowerCase()
    return listed === name || (listed.startsWith(".") && (listed === `.${name}` || name.endsWith(listed)))
  })
}

/** True when `host` is the public origin's host name or `server.allowedHosts` is a list that names it; the default `true` names none. */
export function listedRequestHost(event: HamurEvent, host: string): boolean {
  const { allowedHosts: allowed, origin } = eventInternals(event).settings
  if (origin && new URL(origin).hostname === host.toLowerCase()) return true
  return Array.isArray(allowed) && listedHost(host, allowed)
}

/** Under `server.trustProxy`, the `x-forwarded-host` that a `server.allowedHosts` list does not name, with its host name as a tenant is matched; none when the list names it or there is no list. */
export function unlistedForwardedHost(event: HamurEvent): { host: string; name: string } | undefined {
  const { trustProxy, allowedHosts } = eventInternals(event).settings
  if (!trustProxy || !Array.isArray(allowedHosts)) return undefined
  const host = firstEntry(requestHeaders(inputOf(event)).get("x-forwarded-host"))
  if (!host || !HOST.test(host) || listedHost(host, allowedHosts)) return undefined
  return { host, name: new URL(`http://${host}`).hostname.replace(/\.$/, "") }
}

/** The URL as the request sent it, whatever the public origin: `x-forwarded-proto`, and an `x-forwarded-host` that `server.allowedHosts` admits or the tenant source answered, apply only when `server.trustProxy` is set. An in-process request of an app with tenants has the origin of the request it was made in, whatever its headers. */
export function ownRequestURL(event: HamurEvent): URL {
  const url = new URL(event.url)
  const state = eventInternals(event)
  if (state.ownOrigin !== undefined) return withOrigin(url, state.ownOrigin)
  if (!state.settings.trustProxy) return url
  const proto = firstEntry(requestHeaders(inputOf(event)).get("x-forwarded-proto"))?.toLowerCase()
  if (proto === "http" || proto === "https") url.protocol = `${proto}:`
  const host = firstEntry(requestHeaders(inputOf(event)).get("x-forwarded-host"))
  if (host && HOST.test(host) && (host === state.admittedHost || listedHost(host, state.settings.allowedHosts))) {
    url.host = host
    if (!/:\d+$/.test(host)) url.port = ""
  }
  return url
}

/**
 * The request URL. With a public origin its scheme, host and port are that origin's, or the tenant `url`'s for a request of a
 * `site.tenants` host (matched on its own host), and nothing the request sent changes them. Without a public origin, see `ownRequestURL`.
 */
export function getRequestURL(event: HamurEvent): URL {
  const own = ownRequestURL(event)
  const pinned = pinnedOrigin(event, own)
  return pinned ? withOrigin(own, pinned) : own
}

/** The request's tenant: the one the app handler resolved for it (a tenant source's too), else the `site.tenants` entry of its own host; none for the base site and a prerender request. */
export function requestTenant(
  event: HamurEvent,
  config = eventInternals(event).settings.runtimeConfig,
  own?: URL,
): SiteConfig | undefined {
  const { tenant } = eventInternals(event)
  if (tenant !== undefined) return tenant ?? undefined
  if (!config || isPrerender(inputOf(event))) return undefined
  return tenantOfConfig(config, () => (own ?? ownRequestURL(event)).hostname.replace(/\.$/, ""))
}

/** The host a cache key carries: a tenant's host name as the request sent it, without its port (bounded by the config or the tenant source), else the host of `getRequestURL`, so under a public origin a client-sent `Host` never makes a key of its own. */
export function cacheHost(event: HamurEvent): string {
  if (requestTenant(event)) return ownRequestURL(event).hostname.replace(/\.$/, "")
  return getRequestURL(event).host
}

const siteHashes = new WeakMap<SiteConfig, string>()

/** 16 hex digits of the `url`, `name` and `indexable` of a tenant, the same on every instance. */
function siteHash(site: SiteConfig): string {
  let hash = siteHashes.get(site)
  if (hash === undefined)
    siteHashes.set(site, (hash = inputTextHash(JSON.stringify([site.url, site.name, site.indexable]))))
  return hash
}

/**
 * `<tenant>:<hash>`, the request's tenant in a cache key, `base` for the base site. The hash is of the tenant's `url`, `name` and
 * `indexable`, so an answer rendered with one of them is not found once it changes, and an instance that still has the old value
 * reads and fills only the old entries.
 */
export function tenantKey(event: HamurEvent): string {
  const tenant = requestTenant(event)
  return tenant ? `${tenant.tenant}:${siteHash(tenant)}` : BASE_TENANT
}

/**
 * What every cache key built from a request starts with: `<tenantKey>|<host>` once the app handler resolved a tenant for it (the app
 * has `site.tenants` or a tenant source), else `cacheHost` alone.
 */
export function cacheSite(event: HamurEvent): string {
  if (eventInternals(event).tenant === undefined) return cacheHost(event)
  return `${tenantKey(event)}|${cacheHost(event)}`
}

/** Whether a CDN may mix the hosts of the request's app: it has tenants, and Netlify does not say that its CDN keeps one copy per host. */
export function cdnMixesHosts(event: HamurEvent): boolean {
  return event.runtime.name === "netlify" && eventInternals(event).tenantResolver?.active === true
}

/** The public origin, `app.origin` or `HAMUR_ORIGIN`, for a tenant's request too; `undefined` without one. */
export const publicOrigin = (event: HamurEvent): string | undefined => eventInternals(event).settings.origin

/** The origin `getRequestURL` takes whatever the request sent: none without a public origin, else the tenant's for a tenant's request, else the public origin. */
export function pinnedOrigin(event: HamurEvent, own = ownRequestURL(event)): string | undefined {
  const { origin } = eventInternals(event).settings
  if (!origin) return origin
  return requestTenant(event, undefined, own)?.url ?? origin
}
