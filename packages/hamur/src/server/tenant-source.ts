import { currentOf, type RequestInput } from "../shared/request-input.ts"
import { createError } from "../app/error.ts"
import { BASE_TENANT, normalTenant, tenantHost, tenantSite, type SiteConfig, type SiteTenant } from "../shared/site.ts"
import { tenantEntryProblems } from "../shared/tenant-check.ts"
import { tenantRequestHost } from "./config.ts"
import { requestStore } from "./context.ts"
import { inputOf, eventInternals, type HamurEvent } from "./event.ts"
import { ownRequestURL, unlistedForwardedHost } from "./utils.ts"

/** The default export of the server file `addTenantSource` names: it answers a host that `site.tenants` does not list. */
export interface TenantSource {
  lookup(host: string): Promise<(SiteTenant & { id: string }) | undefined>
  /** The tenant of `id`, which `siteOfTenant` asks outside a request; without it only an id this instance has served a request of is found. */
  byId?(id: string): Promise<(SiteTenant & { id: string }) | undefined>
  /** Seconds an answer is kept per instance, default 30. */
  maxAge?: number
  /** Seconds a miss is kept, default 5. */
  missMaxAge?: number
  /** Called once per request with its tenant resolved, before the `request` hook, static files, route rules and middleware; a `Response` it returns is the answer. */
  gate?(event: HamurEvent): Response | undefined | Promise<Response | undefined>
}

export function defineTenantSource(source: TenantSource): TenantSource {
  return source
}

export interface TenantResolver {
  /** Whether a request has a tenant to look for: the config lists tenants or a source is added. */
  readonly active: boolean
  /** The tenant of `host`, the config list's first, then the source's; `undefined` for the base site, whose own hosts the source is never asked. Rejects with the lookup's error, which it logs. */
  resolve(host: string): Promise<SiteConfig | undefined>
  /** The source's tenant of `host` alone: `undefined` for a host of the config list or of the base site. */
  answered(host: string): Promise<SiteConfig | undefined>
  /** The tenant of `host` without asking the source: the config list's, `null` for the base site, else the source's last answer this instance keeps, past its `maxAge` too; `undefined` when it keeps none. */
  known(host: string): SiteConfig | null | undefined
  /** The site of a request whose lookup failed: no `url`, `name` or `description`, not indexable, no head defaults, tenant `""`. */
  readonly failed: SiteConfig
  /** Whether `host` is the base site's own: the host of `site.url` or of the public origin. */
  baseHost(host: string): boolean
  /** Who serves `host` by the config: the base site, or a tenant of the config list; `undefined` for a host the source is asked of. */
  configured(host: string): "base" | "listed" | undefined
  /** Drops the source's kept answer or miss of each of `hosts`, so the next request of it asks again; a running lookup that asked or answers one of them is asked again, within the time it already has. */
  forget(hosts: readonly string[]): void
  /** Milliseconds after a write for which an instance may still keep what the source answered before it. */
  readonly answerLife: number
  /** Whether the config list holds tenant `id`, which the source's answers never take. */
  listed(id: string): boolean
  /** The tenant of `id`: the config list's entry, the base site for `"base"`, else the source's `byId` answer or, without `byId`, its answer for the primary host of an id this instance has served. Rejects with the source's error, which it logs. */
  byId(id: string): Promise<SiteConfig | undefined>
}

const MAX_AGE = 30
const MISS_MAX_AGE = 5
/** The tenants one instance keeps; only the source's answers add one. */
const KEPT_HOSTS = 10_000
/** The misses one instance keeps, apart from the tenants, so random `Host` values push out only other misses. */
const MISSED_HOSTS = 1_000
/** Milliseconds a lookup has to answer before it counts as failed. */
const LOOKUP_TIMEOUT = 5_000
const ANSWER_LIFE = LOOKUP_TIMEOUT + MAX_AGE * 1000

const seconds = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback

export function createTenantResolver(options: {
  site: SiteConfig
  tenants: ReadonlyMap<string, SiteConfig>
  source?: TenantSource
  /** The base site's own hosts: those of `site.url` and the public origin. */
  baseHosts: () => readonly string[]
  warn: (message: string) => void
  error: (message: string) => void
}): TenantResolver {
  const { site, tenants, source, baseHosts, warn, error } = options
  const ids = new Map<string, SiteConfig>()
  for (const tenant of tenants.values()) if (!ids.has(tenant.tenant)) ids.set(tenant.tenant, tenant)
  const maxAge = seconds(source?.maxAge, MAX_AGE) * 1000
  const missMaxAge = seconds(source?.missMaxAge, MISS_MAX_AGE) * 1000
  const kept = new Map<string, { site: SiteConfig; until: number }>()
  const missed = new Map<string, number>()
  const asking = new Map<string, Promise<SiteConfig | undefined>>()
  const primaryHosts = new Map<string, string>()
  const warned = new Set<string>()
  const missedIds = new Map<string, number>()
  const askingIds = new Map<string, Promise<SiteConfig | undefined>>()
  const warnedIds = new Set<string>()

  const bounded = <K>(map: Map<K, unknown> | Set<K>, key: K, max: number) => {
    map.delete(key)
    if (map.size >= max) map.delete(map.keys().next().value!)
  }

  const keep = (host: string, found: SiteConfig): SiteConfig => {
    missed.delete(host)
    bounded(kept, host, KEPT_HOSTS)
    kept.set(host, { site: found, until: Date.now() + maxAge })
    return found
  }

  const miss = (host: string): undefined => {
    kept.delete(host)
    bounded(missed, host, MISSED_HOSTS)
    missed.set(host, Date.now() + missMaxAge)
    return undefined
  }

  const drop = (host: string, messages: string[]): undefined => {
    if (!warned.has(host)) {
      bounded(warned, host, MISSED_HOSTS)
      warned.add(host)
      for (const message of messages) warn(message)
    }
    return miss(host)
  }

  const missId = (id: string): undefined => {
    bounded(missedIds, id, MISSED_HOSTS)
    missedIds.set(id, Date.now() + missMaxAge)
    return undefined
  }

  const dropId = (id: string, messages: string[]): undefined => {
    if (!warnedIds.has(id)) {
      bounded(warnedIds, id, MISSED_HOSTS)
      warnedIds.add(id)
      for (const message of messages) warn(message)
    }
    return missId(id)
  }

  /** For each running lookup, the hosts `forget` named since it last asked. */
  const running = new Set<Set<string>>()

  const holds = (answer: unknown, hosts: ReadonlySet<string>): boolean => {
    const named = (answer as { hosts?: unknown } | null | undefined)?.hosts
    return Array.isArray(named) && named.some((name) => typeof name === "string" && hosts.has(tenantHost(name) ?? name))
  }

  /** Without `byId` this is the only way from an id to its host, so only then is it never cut. */
  const primary = (id: string, host: string) => {
    if (source?.byId) bounded(primaryHosts, id, KEPT_HOSTS)
    primaryHosts.set(id, host)
  }

  const isBase = (host: string) => baseHosts().includes(host)

  /**
   * The source's answer, asked again while `stale` says a `forget` overtook it. All attempts together have
   * `LOOKUP_TIMEOUT`; a failure is logged as the source failing for `asked`.
   */
  async function answerOf(
    call: () => Promise<unknown>,
    asked: string,
    stale: (answer: unknown, forgotten: ReadonlySet<string>) => boolean,
  ): Promise<unknown> {
    let timer: ReturnType<typeof setTimeout> | undefined
    let late = false
    const forgotten = new Set<string>()
    running.add(forgotten)
    const attempts = async () => {
      for (;;) {
        forgotten.clear()
        const answer = await call()
        if (late || !stale(answer, forgotten)) return answer
      }
    }
    try {
      return await Promise.race([
        attempts(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            late = true
            reject(new Error(`the lookup did not answer in ${LOOKUP_TIMEOUT / 1000} seconds`))
          }, LOOKUP_TIMEOUT)
        }),
      ])
    } catch (cause) {
      error(
        `site.tenants: the tenant source failed for ${asked}: ${cause instanceof Error ? cause.message : String(cause)}`,
      )
      throw cause
    } finally {
      clearTimeout(timer)
      running.delete(forgotten)
    }
  }

  /** The tenant of an answer, or the lines that drop it; `asked` is the host the lines name, the answer's first host when an id was asked. */
  function checked(answer: unknown, id?: string, asked?: string): (SiteTenant & { id: string }) | string[] {
    const problems = tenantEntryProblems(answer, "the tenant source answered", true)
    if (problems.length) return problems.map((problem) => `site.tenants: ${problem}`)
    const tenant = normalTenant(answer as SiteTenant)
    if (id !== undefined && tenant.id !== id)
      return [
        `site.tenants: the tenant source answered id ${JSON.stringify(tenant.id)} when asked for id ${JSON.stringify(id)}`,
      ]
    const shown = JSON.stringify(asked ?? tenant.hosts[0])
    if (ids.has(tenant.id) || tenant.hosts.some((name) => tenants.has(name)))
      return [
        `site.tenants: the tenant source answered ${shown} with id ${JSON.stringify(tenant.id)}, which the config list already holds`,
      ]
    const base = tenant.hosts.find(isBase)
    if (base !== undefined)
      return [
        `site.tenants: the tenant source answered ${shown} with host ${JSON.stringify(base)}, which is the base site's`,
      ]
    return tenant
  }

  async function ask(from: TenantSource, host: string): Promise<SiteConfig | undefined> {
    const answer = await answerOf(
      () => from.lookup(host),
      `host ${JSON.stringify(host)}`,
      (answer, forgotten) => forgotten.has(host) || holds(answer, forgotten),
    )
    if (answer === undefined || answer === null) return miss(host)
    const tenant = checked(answer, undefined, host)
    if (Array.isArray(tenant)) return drop(host, tenant)
    const found = tenantSite(site, tenant)
    primary(tenant.id, tenant.hosts[0]!)
    missedIds.delete(tenant.id)
    return keep(host, found)
  }

  async function askId(byId: NonNullable<TenantSource["byId"]>, id: string): Promise<SiteConfig | undefined> {
    // a miss names no host, so any `forget` may be the write that made the id
    const answer = await answerOf(
      () => byId(id),
      `id ${JSON.stringify(id)}`,
      (answer, forgotten) => (answer === undefined || answer === null ? forgotten.size > 0 : holds(answer, forgotten)),
    )
    if (answer === undefined || answer === null) return missId(id)
    const tenant = checked(answer, id)
    if (Array.isArray(tenant)) return dropId(id, tenant)
    const found = tenantSite(site, tenant)
    primary(id, tenant.hosts[0]!)
    for (const host of tenant.hosts) keep(host, found)
    return found
  }

  function sourceById(byId: NonNullable<TenantSource["byId"]>, id: string): Promise<SiteConfig | undefined> {
    const now = Date.now()
    const host = primaryHosts.get(id)
    const hit = host === undefined ? undefined : kept.get(host)
    if (hit && hit.until > now && hit.site.tenant === id) return Promise.resolve(hit.site)
    const until = missedIds.get(id)
    if (until !== undefined && until > now) return Promise.resolve(undefined)
    let pending = askingIds.get(id)
    if (!pending) {
      pending = askId(byId, id).finally(() => askingIds.delete(id))
      askingIds.set(id, pending)
    }
    return pending
  }

  function answered(host: string): Promise<SiteConfig | undefined> {
    if (!source || tenants.has(host) || isBase(host)) return Promise.resolve(undefined)
    const now = Date.now()
    const hit = kept.get(host)
    if (hit && hit.until > now) return Promise.resolve(hit.site)
    const until = missed.get(host)
    if (until !== undefined && until > now) return Promise.resolve(undefined)
    let pending = asking.get(host)
    if (!pending) {
      pending = ask(source, host).finally(() => asking.delete(host))
      asking.set(host, pending)
    }
    return pending
  }

  async function resolve(host: string): Promise<SiteConfig | undefined> {
    return tenants.get(host) ?? answered(host)
  }

  function known(host: string): SiteConfig | null | undefined {
    const listed = tenants.get(host)
    if (listed) return listed
    if (!source || isBase(host)) return null
    const hit = kept.get(host)
    if (hit) return hit.site
    return missed.has(host) ? null : undefined
  }

  return {
    active: tenants.size > 0 || source !== undefined,
    resolve,
    answered,
    known,
    baseHost: isBase,
    configured: (host) => (tenants.has(host) ? "listed" : isBase(host) ? "base" : undefined),
    forget(hosts) {
      for (const host of hosts) {
        for (const forgotten of running) forgotten.add(host)
        kept.delete(host)
        missed.delete(host)
      }
    },
    answerLife: LOOKUP_TIMEOUT + maxAge,
    listed: (id) => ids.has(id),
    failed: Object.freeze({
      ...site,
      url: undefined,
      name: undefined,
      description: undefined,
      indexable: false,
      headDefaults: false,
      tenant: "",
    }),
    async byId(id) {
      if (id === BASE_TENANT) return site
      const listed = ids.get(id)
      if (listed || !source) return listed
      if (source.byId) return sourceById((asked) => source.byId!(asked), id)
      const host = primaryHosts.get(id)
      if (host === undefined) return undefined
      const found = await resolve(host)
      return found?.tenant === id ? found : undefined
    },
  }
}

let current: TenantResolver | undefined

/** Called by the app handler once it resolved the site, so `siteOfTenant` reads its tenants. */
export function setTenantResolver(resolver: TenantResolver | undefined): void {
  current = resolver
}

/** Whether the app serves tenants: `site.tenants` lists one or a tenant source is added. */
export function servesTenants(): boolean {
  return current?.active === true
}

/** A tenant's site outside a request: the `site.tenants` entry of `id`, else the tenant source's `byId` answer or, for a source without `byId`, its answer for the primary host of an id this instance has served; `undefined` for any other id. Rejects when `byId` fails. */
export function siteOfTenant(id: string): Promise<SiteConfig | undefined> {
  return current ? current.byId(id) : Promise.resolve(undefined)
}

/** The tenants of the app whose request runs now (`null` for a request no app handler serves), else of the app set up last in the process. */
export function runningAppTenants(): TenantResolver | null | undefined {
  const running = requestStore()?.event
  return running ? (eventInternals(running).tenantResolver ?? null) : current
}

/** Whether `site.tenants` of the running app lists tenant `id`, so a tenant source's answer with that id is dropped. */
export function listedTenantId(id: string): boolean {
  return runningAppTenants()?.listed(id) === true
}

/** Who serves `host` by the running app's config, so a tenant source's answer with that host is dropped: the base site, or a tenant of `site.tenants`. */
export function configuredHost(host: string): "base" | "listed" | undefined {
  return runningAppTenants()?.configured(host)
}

/** Whether the running app's tenant source answers `host` with a tenant, kept and bounded as for a request of that host. Rejects with the source's error, which is logged. */
export async function sourceAnswers(host: string): Promise<boolean> {
  return (await runningAppTenants()?.answered(host)) !== undefined
}

/** Milliseconds after a write for which any instance may still serve a tenant the source answered before it: the time a lookup has, then `maxAge`. */
export function tenantAnswerLife(): number {
  return runningAppTenants()?.answerLife ?? ANSWER_LIFE
}

/** Drops what this instance keeps of `hosts` from the running app's tenant source, after a write moved one of them to another tenant; other instances keep theirs for `maxAge`. */
export function forgetTenantHosts(hosts: readonly string[]): void {
  runningAppTenants()?.forget(hosts)
}

/**
 * The tenant of the request a cache's `invalidate`, `expire` or `resolveKeys` names, resolved as the app handler does. While the
 * tenant source fails, a host takes the tenant this instance last had for it (`known`); a host it never had rejects with the source's error.
 */
export async function resolveKeyTenant(resolver: TenantResolver | null | undefined, event: HamurEvent): Promise<void> {
  if (!resolver?.active) return
  const state = eventInternals(event)
  const host = tenantRequestHost(event)
  if (host === undefined) {
    state.tenant = null
    return
  }
  try {
    await findTenant(resolver, event, host)
  } catch (cause) {
    const forwarded = unlistedForwardedHost(event)
    const admitted = forwarded && resolver.known(forwarded.name)
    if (admitted) {
      state.admittedHost = forwarded.host
      state.tenant = admitted
      return
    }
    const known = resolver.known(host)
    if (known === undefined) throw cause
    state.tenant = known
  }
}

async function findTenant(resolver: TenantResolver, event: HamurEvent, host: string): Promise<void> {
  const state = eventInternals(event)
  const forwarded = unlistedForwardedHost(event)
  const answer = forwarded && (await resolver.answered(forwarded.name))
  if (answer) {
    state.admittedHost = forwarded.host
    state.tenant = answer
    return
  }
  state.tenant = (await resolver.resolve(host)) ?? null
}

const callers = new WeakMap<Request, HamurEvent | null>()

/** An in-process `$fetch`: the request is served as the tenant `caller` was resolved to, or as the base site when no request made it. */
export function linkTenant(request: Request, caller: HamurEvent | undefined): void {
  callers.set(request, caller ?? null)
}

/** The `client` of a request: that of the event which called it in process, `undefined` for one from outside. */
export function clientOf(request: RequestInput): HamurEvent | null | undefined {
  const current = currentOf(request)
  const caller = current && callers.get(current)
  if (!caller) return caller
  const { client } = eventInternals(caller)
  return client === undefined ? caller : client
}

/** Whether the app handler matched the request to no tenant while its own host is not the base site's: a host nobody owns. False for an app without tenants, a prerender request and a request no app handler resolved. */
export function unownedRequestHost(event: HamurEvent): boolean {
  const { tenantResolver, tenant, unownedHost } = eventInternals(event)
  if (!tenantResolver?.active || tenant !== null) return false
  if (unownedHost !== undefined) return unownedHost
  const host = tenantRequestHost(event)
  return host !== undefined && !tenantResolver.baseHost(host)
}

/**
 * Resolves the request's tenant once, before the middleware and the route rules. Under `server.trustProxy` an `X-Forwarded-Host`
 * that a `server.allowedHosts` list does not name is taken only when the source answers it with a tenant; else the request's own
 * host is matched. A failing source answers 503, with the request's site `failed`, never the base site. An in-process request takes
 * the tenant and the origin of the request it was made in, never those of its own host and headers.
 */
export async function resolveRequestTenant(resolver: TenantResolver | undefined, event: HamurEvent): Promise<void> {
  if (!resolver) return
  const state = eventInternals(event)
  state.tenantResolver = resolver
  if (!resolver.active) return
  const current = currentOf(inputOf(event))
  const caller = current && callers.get(current)
  if (caller !== undefined) {
    const from = caller && eventInternals(caller)
    state.tenant = (from?.tenantResolver === resolver && from.tenant) || null
    state.ownOrigin = caller ? ownRequestURL(caller).origin : event.url.origin
    state.unownedHost = caller !== null && unownedRequestHost(caller)
    if (state.tenant === resolver.failed) throw createError({ status: 503 })
    return
  }
  const host = tenantRequestHost(event)
  if (host === undefined) {
    state.tenant = null
    return
  }
  try {
    await findTenant(resolver, event, host)
  } catch {
    state.tenant = resolver.failed
    throw createError({ status: 503 })
  }
}
