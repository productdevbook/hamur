import type { Database } from "@hamur/db"
import { cacheTag, useSiteConfig, type HamurEvent, type TenantSource } from "hamur/server"
import { BASE_TENANT, isCacheFork, listedTenantId } from "hamur/server/internal"
import type { CmsTenant } from "../types.ts"
import { settingsTag } from "./cache-tags.ts"

type Answer = NonNullable<Awaited<ReturnType<TenantSource["lookup"]>>>
type Status = CmsTenant["status"]

interface Row {
  id: string
  name: string
  status: Status
  settings: unknown
  primary_host: string | null
}

/** The tenants this instance's source last answered as `suspended`, unbounded: one dropped would serve a suspended site. */
const suspended = new Set<string>()

/** Whether this instance's source last answered tenant `id` as `suspended`. */
export function isSuspended(id: string): boolean {
  return suspended.has(id)
}

/** The base site's id and one `site.tenants` lists are never a CMS tenant's: the resolver drops such an answer, so its status is not kept. */
function noteStatus(id: string, status: Status): void {
  if (id === BASE_TENANT || listedTenantId(id)) return
  if (status === "suspended") suspended.add(id)
  else suspended.delete(id)
}

/** A tenant's `settings`: JSON text on SQLite and D1, a value on Postgres and MySQL. */
export function settingsOf(value: unknown): Record<string, unknown> {
  const parsed = typeof value === "string" ? (JSON.parse(value) as unknown) : value
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {}
}

/** `settings` as `useTenant` gives it: without the webhooks, whose secrets and URLs no page or cache may hold. */
export function tenantSettings(value: unknown): Record<string, unknown> {
  const { webhooks: _, ...settings } = settingsOf(value)
  return settings
}

/** The sites a sweep looks after: the base site, those `site.tenants` lists and, with `cms.tenancy`, the `active` ones of `cms_tenants`. */
export async function sweptTenants(db: Database, listed: readonly string[], tenancy: boolean): Promise<string[]> {
  const rows = tenancy
    ? await db.sql<{ id: string }>`select id from cms_tenants where status = 'active' order by id`
    : []
  return [...new Set([BASE_TENANT, ...listed, ...rows.map(({ id }) => id)])]
}

function answerOf(row: Row, host: string): Answer {
  noteStatus(row.id, row.status)
  return {
    id: row.id,
    hosts: [host],
    url: `https://${row.primary_host ?? host}`,
    name: row.name,
    indexable: settingsOf(row.settings).indexable !== false,
  }
}

/**
 * The tenants made at run time: a verified `cms_domains` host of a tenant whose status is `active` or `suspended`, as
 * `{ id, hosts: [host], url: "https://<primary host>", name, indexable }`; `byId` answers a tenant by its primary host.
 */
export function createCmsTenantSource({ database }: { database: () => Database }): TenantSource {
  return {
    async lookup(host) {
      const row = await database().first<Row>`select t.id, t.name, t.status, t.settings, p.host as primary_host
        from cms_domains d
        join cms_tenants t on t.id = d.tenant_id
        left join cms_domains p on p.tenant_id = t.id and p.is_primary = 1 and p.verified_at is not null
        where d.host = ${host} and d.verified_at is not null and t.status in ('active', 'suspended')`
      return row ? answerOf(row, host) : undefined
    },
    async byId(id) {
      const row = await database().first<Row>`select t.id, t.name, t.status, t.settings, p.host as primary_host
        from cms_tenants t
        join cms_domains p on p.tenant_id = t.id and p.is_primary = 1 and p.verified_at is not null
        where t.id = ${id} and t.status in ('active', 'suspended')`
      return row?.primary_host ? answerOf(row, row.primary_host) : undefined
    },
  }
}

/** `useTenant` over a connection: the `cms_tenants` row of the request's site. */
export function createTenantReader({ database }: { database: () => Database }) {
  return async (event: HamurEvent): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined> => {
    const { tenant } = useSiteConfig(event)
    if (isCacheFork(event)) await cacheTag(event, settingsTag(tenant))
    const row = await database().first<{
      id: string
      plan: string
      status: Status
      settings: unknown
    }>`select id, plan, status, settings from cms_tenants where id = ${tenant}`
    return row && { id: row.id, plan: row.plan, status: row.status, settings: tenantSettings(row.settings) }
  }
}
