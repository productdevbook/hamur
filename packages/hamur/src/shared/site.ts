import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2472 } from "./diagnostics/server/HAMUR_E2472.ts"

/** What `site` of the config is, the run-time resolution of its env overrides, and the frozen value `useSiteConfig` returns. */
export interface SiteConfig {
  readonly url: string | undefined
  readonly name: string | undefined
  readonly description: string | undefined
  readonly env: string
  readonly indexable: boolean
  readonly canonicalQuery: readonly string[]
  readonly headDefaults: boolean
  /** The id of the request's tenant, `"base"` for the base site, `""` when the tenant source failed. */
  readonly tenant: string
}

/** `site` of the config: `ResolvedConfig.site` holds it with `url` normalised and `env` set to the mode when the config has none. */
export interface SiteBase {
  url?: string
  name?: string
  description?: string
  env: string
  /** Only when the config sets it; otherwise `indexable` follows the resolved `env`. */
  indexable?: boolean
  canonicalQuery: string[]
  headDefaults: boolean
  /** Only when the config lists tenants; `hosts` in their URL form, `url` normalised, `id` filled. */
  tenants?: SiteTenant[]
}

/** One entry of `site.tenants`. */
export interface SiteTenant {
  id?: string
  hosts: string[]
  url: string
  name?: string
  indexable?: boolean
}

export interface SiteInput {
  url?: string
  name?: string
  description?: string
  env?: string
  indexable?: boolean
  canonicalQuery?: string[]
  headDefaults?: boolean
  tenants?: SiteTenant[]
}

type Env = Record<string, string | undefined>

/** The origin of `value` when it is an `http:` or `https:` origin with at most one trailing slash, else `undefined`. */
export function siteOrigin(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined
  return url.origin.toLowerCase() === value.replace(/\/$/, "").toLowerCase() ? url.origin : undefined
}

/** The host as a request URL holds it (IDN as punycode) when `value` is a lower-case host name without a port, wildcard or trailing dot, else `undefined`. */
export function tenantHost(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    value === "" ||
    value !== value.toLowerCase() ||
    /[\s:*/\\@?#[\]%]/.test(value) ||
    value.endsWith(".")
  )
    return undefined
  try {
    return new URL(`http://${value}`).hostname || undefined
  } catch {
    return undefined
  }
}

/** The id of the base site, which no tenant may take. */
export const BASE_TENANT = "base"

export const TENANT_ID = /^[a-z0-9][a-z0-9-]{0,62}$/

/** The id of a tenant that sets none: its first host with every character outside `[a-z0-9-]` turned into `-`. */
export const defaultTenantId = (host: string): string => host.replace(/[^a-z0-9-]/g, "-")

/** A checked tenant entry with `hosts` in their URL form, `url` normalised and `id` filled. */
export function normalTenant(tenant: SiteTenant): SiteTenant & { id: string } {
  const hosts = tenant.hosts.map((host) => tenantHost(host) ?? host)
  return {
    id: tenant.id ?? defaultTenantId(hosts[0]!),
    hosts,
    url: siteOrigin(tenant.url) ?? tenant.url,
    ...(tenant.name === undefined ? {} : { name: tenant.name }),
    ...(tenant.indexable === undefined ? {} : { indexable: tenant.indexable }),
  }
}

/** `site` after validation: defaults filled, `url` normalised. */
export function siteBase(input: SiteInput | undefined, mode: string): SiteBase {
  const url = siteOrigin(input?.url)
  return {
    ...(url === undefined ? {} : { url }),
    ...(input?.name === undefined ? {} : { name: input.name }),
    ...(input?.description === undefined ? {} : { description: input.description }),
    env: input?.env ?? mode,
    ...(input?.indexable === undefined ? {} : { indexable: input.indexable }),
    canonicalQuery: [...(input?.canonicalQuery ?? [])],
    headDefaults: input?.headDefaults ?? true,
    ...(input?.tenants?.length ? { tenants: input.tenants.map(normalTenant) } : {}),
  }
}

const present = (value: string | undefined): string | undefined =>
  value === undefined || value === "" ? undefined : value

function platformEnv(env: Env, preset: string): string | undefined {
  if (preset.startsWith("vercel")) return present(env.VERCEL_ENV)
  if (preset.startsWith("netlify")) {
    const context = present(env.CONTEXT)
    return context === "deploy-preview" ? "preview" : context === "dev" ? "development" : context
  }
  return undefined
}

/** `base` with `HAMUR_SITE_URL`, `HAMUR_SITE_NAME`, `HAMUR_SITE_ENV` and the platform's variable applied, then `indexable` derived; the result is frozen. */
export function resolveSite(base: SiteBase, env: Env, preset: string): SiteConfig {
  const rawUrl = present(env.HAMUR_SITE_URL)
  let url = base.url
  if (rawUrl !== undefined) {
    url = siteOrigin(rawUrl)
    if (url === undefined) throw new DiagnosticError(HAMUR_E2472, { value: JSON.stringify(rawUrl) })
  }
  const siteEnv = present(env.HAMUR_SITE_ENV) ?? platformEnv(env, preset) ?? base.env
  const site: SiteConfig = {
    url,
    name: present(env.HAMUR_SITE_NAME) ?? base.name,
    description: base.description,
    env: siteEnv,
    indexable: base.indexable ?? siteEnv === "production",
    canonicalQuery: Object.freeze([...base.canonicalQuery]),
    headDefaults: base.headDefaults,
    tenant: BASE_TENANT,
  }
  return Object.freeze(site)
}

/** `site` with the tenant's `id`, `url`, `name` and `indexable` over it, frozen. */
export function tenantSite(site: SiteConfig, tenant: SiteTenant): SiteConfig {
  return Object.freeze({
    ...site,
    url: tenant.url,
    name: tenant.name ?? site.name,
    indexable: tenant.indexable ?? site.indexable,
    tenant: tenant.id ?? defaultTenantId(tenant.hosts[0]!),
  })
}

/** Each tenant host to `site` with that tenant over it (`tenantSite`), one object per tenant. */
export function tenantSites(site: SiteConfig, tenants: readonly SiteTenant[] = []): ReadonlyMap<string, SiteConfig> {
  const hosts = new Map<string, SiteConfig>()
  for (const tenant of tenants) {
    const own = tenantSite(site, tenant)
    for (const host of tenant.hosts) if (!hosts.has(host)) hosts.set(host, own)
  }
  return hosts
}

/** The keys of `site` that differ from what `siteFromPayload` assumes, or `undefined` when none does: the payload carries nothing for a default site. */
export function payloadSite(site: SiteConfig): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {}
  if (site.url !== undefined) out.url = site.url
  if (site.name !== undefined) out.name = site.name
  if (site.description !== undefined) out.description = site.description
  if (site.env !== "production") out.env = site.env
  if (site.indexable !== (site.env === "production")) out.indexable = site.indexable
  if (site.canonicalQuery.length) out.canonicalQuery = [...site.canonicalQuery]
  if (!site.headDefaults) out.headDefaults = false
  if (site.tenant !== BASE_TENANT) out.tenant = site.tenant
  return Object.keys(out).length ? out : undefined
}

const byConfig = new WeakMap<object, { site: SiteConfig; tenants: ReadonlyMap<string, SiteConfig> }>()

/** The server ties the site it resolved, and its tenants, to the runtime config object it resolved with, so `useSiteConfig(event)` finds them through the event's config. */
export function bindSite(config: object, site: SiteConfig, tenants: ReadonlyMap<string, SiteConfig> = new Map()): void {
  byConfig.set(config, { site, tenants })
}

/** The tenant whose hosts hold `host()`; `host` is read only when the config has tenants. */
export function tenantOfConfig(config: object, host: () => string | undefined): SiteConfig | undefined {
  const bound = byConfig.get(config)
  if (!bound?.tenants.size) return undefined
  const name = host()
  return name === undefined ? undefined : bound.tenants.get(name)
}

/** The tenant whose hosts hold `host()`, else the base site; `host` is read only when the config has tenants. */
export function siteOfConfig(config: object, host?: () => string | undefined): SiteConfig | undefined {
  const bound = byConfig.get(config)
  if (!bound) return undefined
  return (host && tenantOfConfig(config, host)) || bound.site
}

/** A `SiteConfig` from the payload's `config.site`, which is JSON: missing keys take their defaults. */
export function siteFromPayload(value: unknown): SiteConfig {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof SiteConfig, unknown>>
  const text = (item: unknown) => (typeof item === "string" ? item : undefined)
  const site: SiteConfig = {
    url: text(raw.url),
    name: text(raw.name),
    description: text(raw.description),
    env: text(raw.env) ?? "production",
    indexable: typeof raw.indexable === "boolean" ? raw.indexable : (text(raw.env) ?? "production") === "production",
    canonicalQuery: Object.freeze(
      Array.isArray(raw.canonicalQuery)
        ? raw.canonicalQuery.filter((item): item is string => typeof item === "string")
        : [],
    ),
    headDefaults: raw.headDefaults !== false,
    tenant: text(raw.tenant) ?? BASE_TENANT,
  }
  return Object.freeze(site)
}
