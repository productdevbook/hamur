import { BASE_TENANT, normalTenant, tenantSite, type SiteConfig, type SiteTenant } from "../shared/site.ts"
import { tenantEntryProblems } from "../shared/tenant-check.ts"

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
  /** The tenant of `host`, the config list's first, then the source's; `undefined` for the base site. Rejects with the lookup's error, which it logs. */
  resolve(host: string): Promise<SiteConfig | undefined>
  /** The tenant of `id`: the config list's entry, else the source's answer for the primary host of that id; the base site for `"base"`. */
  byId(id: string): Promise<SiteConfig | undefined>
}

const MAX_AGE = 30
const MISS_MAX_AGE = 5
/** The hosts whose answers one instance keeps; a request with any `Host` header adds one. */
const KEPT_HOSTS = 10_000

const seconds = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback

export function createTenantResolver(options: {
  site: SiteConfig
  tenants: ReadonlyMap<string, SiteConfig>
  source?: TenantSource
  warn: (message: string) => void
  error: (message: string) => void
}): TenantResolver {
  const { site, tenants, source, warn, error } = options
  const ids = new Map<string, SiteConfig>()
  for (const tenant of tenants.values()) if (!ids.has(tenant.tenant)) ids.set(tenant.tenant, tenant)
  const maxAge = seconds(source?.maxAge, MAX_AGE) * 1000
  const missMaxAge = seconds(source?.missMaxAge, MISS_MAX_AGE) * 1000
  const kept = new Map<string, { site: SiteConfig | undefined; until: number }>()
  const asking = new Map<string, Promise<SiteConfig | undefined>>()
  const primaryHosts = new Map<string, string>()
  const warned = new Set<string>()

  const keep = (host: string, found: SiteConfig | undefined, age: number): SiteConfig | undefined => {
    kept.delete(host)
    if (kept.size >= KEPT_HOSTS) kept.delete(kept.keys().next().value!)
    kept.set(host, { site: found, until: Date.now() + age })
    return found
  }

  const drop = (host: string, messages: string[]): undefined => {
    if (!warned.has(host)) {
      warned.add(host)
      for (const message of messages) warn(message)
    }
    keep(host, undefined, missMaxAge)
    return undefined
  }

  async function ask(from: TenantSource, host: string): Promise<SiteConfig | undefined> {
    let answer: unknown
    try {
      answer = await from.lookup(host)
    } catch (cause) {
      error(
        `site.tenants: the tenant source failed for host ${JSON.stringify(host)}: ${cause instanceof Error ? cause.message : String(cause)}`,
      )
      throw cause
    }
    if (answer === undefined || answer === null) return keep(host, undefined, missMaxAge)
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
    const found = tenantSite(site, tenant)
    primaryHosts.set(tenant.id, tenant.hosts[0]!)
    return keep(host, found, maxAge)
  }

  async function resolve(host: string): Promise<SiteConfig | undefined> {
    const listed = tenants.get(host)
    if (listed || !source) return listed
    const hit = kept.get(host)
    if (hit && hit.until > Date.now()) return hit.site
    let pending = asking.get(host)
    if (!pending) {
      pending = ask(source, host).finally(() => asking.delete(host))
      asking.set(host, pending)
    }
    return pending
  }

  return {
    active: tenants.size > 0 || source !== undefined,
    resolve,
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

/** A tenant's site outside a request: the `site.tenants` entry of `id`, else the tenant source's answer for its primary host; `undefined` for an unknown id. */
export function siteOfTenant(id: string): Promise<SiteConfig | undefined> {
  return current ? current.byId(id) : Promise.resolve(undefined)
}
