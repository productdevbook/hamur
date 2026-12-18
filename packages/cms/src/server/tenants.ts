import type { Database } from "@hamur/db"
import type { TenantSource } from "hamur/server"
import type { CmsTenant } from "../types.ts"

type Answer = NonNullable<Awaited<ReturnType<TenantSource["lookup"]>>>
type Status = CmsTenant["status"]

interface Row {
  id: string
  name: string
  status: Status
  settings: unknown
  primary_host: string | null
}

/** As many tenants as the core's resolver keeps per instance. */
const KEPT = 10_000

const statuses = new Map<string, Status>()

/** The status of a tenant as this instance's source last answered it; `undefined` for one it never answered. */
export function tenantStatus(id: string): Status | undefined {
  return statuses.get(id)
}

function noteStatus(id: string, status: Status): void {
  statuses.delete(id)
  if (statuses.size >= KEPT) statuses.delete(statuses.keys().next().value!)
  statuses.set(id, status)
}

/** A tenant's `settings`: JSON text on SQLite and D1, a value on Postgres and MySQL. */
export function settingsOf(value: unknown): Record<string, unknown> {
  const parsed = typeof value === "string" ? (JSON.parse(value) as unknown) : value
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {}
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
