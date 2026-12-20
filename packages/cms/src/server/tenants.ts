import type { Database } from "@hamur/db"
import { cacheTag, revalidateTag, useLogger, useSiteConfig, type HamurEvent, type TenantSource } from "hamur/server"
import { BASE_TENANT, isCacheFork, listedTenantId } from "hamur/server/internal"
import type { CmsIsolation, CmsTenant } from "../types.ts"
import { settingsTag } from "./cache-tags.ts"
import { noteIsolation } from "./shared.ts"

type Answer = NonNullable<Awaited<ReturnType<TenantSource["lookup"]>>>
type Status = CmsTenant["status"]

interface Row {
  id: string
  name: string
  status: Status
  settings: unknown
  isolation: CmsIsolation
  primary_host: string | null
}

/** The tenants this instance's source last answered as `suspended`, unbounded: one dropped would serve a suspended site. */
const suspended = new Set<string>()

/** Whether this instance's source last answered tenant `id` as `suspended`. */
export function isSuspended(id: string): boolean {
  return suspended.has(id)
}

/** The base site's id and one `site.tenants` lists are never a CMS tenant's: the resolver drops such an answer, so nothing of it is kept. */
function noteRow({ id, status, isolation }: Row): void {
  if (id === BASE_TENANT || listedTenantId(id)) return
  noteIsolation(id, isolation)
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

/** `settings` as `useTenant` gives it: without the webhooks and the address of the forms' mail, which no page or cache may hold. */
export function tenantSettings(value: unknown): Record<string, unknown> {
  const { webhooks: _, formsTo: _to, ...settings } = settingsOf(value)
  return settings
}

/** The sites a sweep looks after: the base site, those `site.tenants` lists and, with `cms.tenancy`, the `active` ones of `cms_tenants`. */
export async function sweptTenants(db: Database, listed: readonly string[], tenancy: boolean): Promise<string[]> {
  const rows = tenancy
    ? await db.sql<{ id: string }>`select id from cms_tenants where status = 'active' order by id`
    : []
  return [...new Set([BASE_TENANT, ...listed, ...rows.map(({ id }) => id)])]
}

/** Moves a site whose rows are written from `provisioning` to `active`, then revalidates what read its status. */
export async function activateTenant(db: Database, tenant: string): Promise<void> {
  const { changes } =
    await db.run`update cms_tenants set status = 'active' where id = ${tenant} and status = 'provisioning'`
  if (changes > 0) await revalidateTenant(tenant, "active")
}

/** Revalidates what read the plan or the status of `tenant`, which is `now` once the write has committed, so a failure is logged. */
export async function revalidateTenant(tenant: string, now: string): Promise<void> {
  try {
    await revalidateTag(settingsTag(tenant), { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: site ${JSON.stringify(tenant)} is ${now}, but what its cached pages show of its status is not revalidated`,
      )
  }
}

/** The sites one sweep finishes. */
const FINISH_MAX = 100

/** How long one sweep starts on sites to finish, in ms; each with a database of its own is opened and migrated. */
const FINISH_FOR = 15_000

/** The sites this instance could not finish, the one that failed last at the end. */
const unfinished = new Set<string>()

/** Has `finish` activate the sites a signup wrote and did not activate, as after a crash; those of one sweep fail apart from each other, and the next one starts with the others. */
export async function finishSignups(
  db: Database,
  log: { error(error: unknown, message: string): void },
  finish: (id: string) => Promise<unknown> = (id) => activateTenant(db, id),
): Promise<void> {
  const until = Date.now() + FINISH_FOR
  const rows = await db.sql<{ id: string }>`select t.id from cms_tenants t
    join cms_domains d on d.tenant_id = t.id and d.is_primary = 1 and d.verified_at is not null
    where t.status = 'provisioning' order by t.created_at, t.id limit ${FINISH_MAX}`
  const waiting = new Set(rows.map(({ id }) => id))
  for (const id of unfinished) if (!waiting.has(id)) unfinished.delete(id)
  for (const id of [...[...waiting].filter((id) => !unfinished.has(id)), ...unfinished]) {
    if (Date.now() >= until) return
    unfinished.delete(id)
    try {
      await finish(id)
    } catch (error) {
      unfinished.add(id)
      log.error(error, `cms: site ${JSON.stringify(id)} could not be activated; the next sweep tries again`)
    }
  }
}

function answerOf(row: Row, host: string): Answer {
  noteRow(row)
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
      const row = await database()
        .first<Row>`select t.id, t.name, t.status, t.settings, t.isolation, p.host as primary_host
        from cms_domains d
        join cms_tenants t on t.id = d.tenant_id
        left join cms_domains p on p.tenant_id = t.id and p.is_primary = 1 and p.verified_at is not null
        where d.host = ${host} and d.verified_at is not null and t.status in ('active', 'suspended')`
      return row ? answerOf(row, host) : undefined
    },
    async byId(id) {
      const row = await database()
        .first<Row>`select t.id, t.name, t.status, t.settings, t.isolation, p.host as primary_host
        from cms_tenants t
        join cms_domains p on p.tenant_id = t.id and p.is_primary = 1 and p.verified_at is not null
        where t.id = ${id} and t.status in ('active', 'suspended')`
      return row?.primary_host ? answerOf(row, row.primary_host) : undefined
    },
  }
}

/** `useTenant` over a connection: the `cms_tenants` row of the request's site, without a `theme` that `themes`, `cms.themes`, does not list; an app that lists none reads the one that is stored. */
export function createTenantReader({
  database,
  themes = [],
}: {
  database: () => Database
  themes?: readonly string[]
}) {
  return async (event: HamurEvent): Promise<Pick<CmsTenant, "id" | "plan" | "status" | "settings"> | undefined> => {
    const { tenant } = useSiteConfig(event)
    if (isCacheFork(event)) await cacheTag(event, settingsTag(tenant))
    const row = await database().first<{
      id: string
      plan: string
      status: Status
      settings: unknown
    }>`select id, plan, status, settings from cms_tenants where id = ${tenant}`
    if (!row) return undefined
    const { theme, ...settings } = tenantSettings(row.settings)
    const isListed = theme !== undefined && theme !== "" && (!themes.length || themes.includes(theme as string))
    return { id: row.id, plan: row.plan, status: row.status, settings: isListed ? { theme, ...settings } : settings }
  }
}
