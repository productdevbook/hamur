import { createError } from "../app/error.ts"
import { BASE_TENANT, normalTenant, tenantSite, type SiteConfig, type SiteTenant } from "../shared/site.ts"
import { tenantEntryProblems } from "../shared/tenant-check.ts"
import { tenantRequestHost } from "./config.ts"
import { requestStore } from "./context.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { unlistedForwardedHost } from "./utils.ts"

/** The default export of the server file `addTenantSource` names: it answers a host that `site.tenants` does not list. */
export interface TenantSource {
  lookup(host: string): Promise<(SiteTenant & { id: string }) | undefined>
  /** Seconds an answer is kept per instance, default 30. */
  maxAge?: number
  /** Seconds a miss is kept, default 5. */
  missMaxAge?: number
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
  /** The tenant of `id`: the config list's entry, else the source's answer for the primary host of that id; the base site for `"base"`. */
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

  const isBase = (host: string) => baseHosts().includes(host)

  async function ask(from: TenantSource, host: string): Promise<SiteConfig | undefined> {
    let answer: unknown
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      answer = await Promise.race([
        from.lookup(host),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`the lookup did not answer in ${LOOKUP_TIMEOUT / 1000} seconds`)),
            LOOKUP_TIMEOUT,
          )
        }),
      ])
    } catch (cause) {
      error(
        `site.tenants: the tenant source failed for host ${JSON.stringify(host)}: ${cause instanceof Error ? cause.message : String(cause)}`,
      )
      throw cause
    } finally {
      clearTimeout(timer)
    }
    if (answer === undefined || answer === null) return miss(host)
    const problems = tenantEntryProblems(answer, "the tenant source answered", true)
    if (problems.length)
      return drop(
        host,
        problems.map((problem) => `site.tenants: ${problem}`),
      )
    const tenant = normalTenant(answer as SiteTenant)
    if (ids.has(tenant.id) || tenant.hosts.some((name) => tenants.has(name)))
      return drop(host, [
        `site.tenants: the tenant source answered ${JSON.stringify(host)} with id ${JSON.stringify(tenant.id)}, which the config list already holds`,
      ])
    const base = tenant.hosts.find(isBase)
    if (base !== undefined)
      return drop(host, [
        `site.tenants: the tenant source answered ${JSON.stringify(host)} with host ${JSON.stringify(base)}, which is the base site's`,
      ])
    const found = tenantSite(site, tenant)
    primaryHosts.set(tenant.id, tenant.hosts[0]!)
    return keep(host, found)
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

/** A tenant's site outside a request: the `site.tenants` entry of `id`, else the tenant source's answer for the primary host of an id this instance has served; `undefined` for any other id. */
export function siteOfTenant(id: string): Promise<SiteConfig | undefined> {
  return current ? current.byId(id) : Promise.resolve(undefined)
}

/** The tenants of the app whose request runs now (`null` for a request no app handler serves), else of the app set up last in the process. */
export function runningAppTenants(): TenantResolver | null | undefined {
  const running = requestStore()?.event
  return running ? (eventInternals(running).tenantResolver ?? null) : current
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

/**
 * Resolves the request's tenant once, before the middleware and the route rules. Under `server.trustProxy` an `X-Forwarded-Host`
 * that a `server.allowedHosts` list does not name is taken only when the source answers it with a tenant; else the request's own
 * host is matched. A failing source answers 503, with the request's site `failed`, never the base site.
 */
export async function resolveRequestTenant(resolver: TenantResolver | undefined, event: HamurEvent): Promise<void> {
  if (!resolver) return
  const state = eventInternals(event)
  state.tenantResolver = resolver
  if (!resolver.active) return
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
