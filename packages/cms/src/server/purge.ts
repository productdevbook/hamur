import type { Database } from "@hamur/db"
import { revalidateTag, useStorage } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import { unlocked, lockSite } from "./admin/domains.ts"
import { collectionTag, mediaTag, menusTag, missingMediaTag, settingsTag } from "./cache-tags.ts"
import { forgetExports, hasExport, type SiteExports } from "./export.ts"
import { tenantBlobPath } from "./keys.ts"
import { bindAs, bindJson, statement, timeOf, type Bind } from "./publish.ts"
import { SITE_TABLES } from "./site-tables.ts"

const DAY = 86_400_000
/** The `deleted_at` of a site whose removal began: no restore takes it back, and each run goes on with it. */
const CLAIMED = new Date(0)
/** The folders of a site in the blob store, every blob the CMS writes; an app may keep its own beside them. */
const FOLDERS = [".media", "search", "exports"]

export interface PurgeOptions {
  db: Database
  exports: SiteExports
  /** `cms.tenancy.graceDays`. */
  graceDays: number
  log: { error(error: unknown, message: string): void }
  now?: Date
  signal?: AbortSignal
}

/** A site deleted at this time or before it is past its days of grace at `now`. */
export const graceEnd = (graceDays: number, now: Date): Date => new Date(now.getTime() - graceDays * DAY)

/** When the rows and the media of a site deleted at `deletedAt` go. */
export const removalOf = (deletedAt: unknown, graceDays: number): string =>
  new Date(timeOf(deletedAt) + graceDays * DAY).toISOString()

const isOver = (bind: Bind, tenant: string, end: Date) =>
  `id = ${bind(tenant)} AND status = 'deleting' AND deleted_at <= ${bind(end)}`

/** Deletes the rows of `tenant` in `table` while the site is past its days of grace. */
const emptied = (table: string, tenant: string, end: Date) =>
  statement(
    (bind) =>
      `DELETE FROM ${table} WHERE tenant_id = ${bind(tenant)} AND EXISTS (SELECT 1 FROM cms_tenants WHERE ${isOver(bind, tenant, end)})`,
  )

/** What cached answers of the site read, so none of them is served to a later site of the same id. */
async function revalidateSite(db: Database, tenant: string): Promise<void> {
  const rows = await db.sql<{
    name: string
  }>`SELECT name FROM cms_collections WHERE tenant_id = ${tenant} UNION SELECT collection AS name FROM cms_entries WHERE tenant_id = ${tenant}`
  const tags = [settingsTag, menusTag, mediaTag, missingMediaTag].map((tagOf) => tagOf(tenant))
  for (const tag of [...tags, ...rows.map(({ name }) => collectionTag(tenant, name))])
    await revalidateTag(tag, { mode: "expire" })
}

async function deleteBlobs({ exports, signal }: PurgeOptions, tenant: string): Promise<void> {
  const store = exports.store()
  for (const folder of FOLDERS) {
    const prefix = `${tenantBlobPath(tenant, folder)}/`
    let before: string | undefined
    for (;;) {
      signal?.throwIfAborted()
      const { blobs } = await store.list({ prefix })
      const [first] = blobs
      if (!first) break
      if (first.pathname === before) throw new Error(`${before} is still in the blob store after its delete`)
      before = first.pathname
      await store.delete(blobs.map(({ pathname }) => pathname))
    }
  }
}

/** The audit row of the base site, the one trace of the site that stays. */
const note = (tenant: string, plan: string, now: Date, end: Date) =>
  statement((bind, dialect) => {
    const columns = [
      bindAs(bind, dialect, BASE_TENANT, "text"),
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, now, "timestamptz"),
      "'platform'",
      bindJson(bind, dialect, { site: tenant, from: { plan, status: "deleting" }, to: null }),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, action, detail) SELECT ${columns.join(", ")} FROM cms_tenants WHERE ${isOver(bind, tenant, end)}`
  })

/**
 * Removes a site that is past its days of grace, once its export is there: what its cached answers read, its blobs, then its rows. Every
 * step can run again and asks for the end of the grace itself, and the row of `cms_tenants` goes last, so the next run finishes one
 * that stopped anywhere.
 */
async function purgeTenant(
  options: PurgeOptions,
  { id: tenant, plan, deleted_at }: { id: string; plan: string; deleted_at: unknown },
  now: Date,
): Promise<void> {
  const { db, exports, graceDays, signal } = options
  const end = graceEnd(graceDays, now)
  const deletedAt = timeOf(deleted_at)
  if (deletedAt > CLAIMED.getTime() + DAY) {
    if (!(await hasExport(exports, tenant, new Date(deletedAt), now))) return
    const { changes } =
      await db.run`${statement((bind) => `UPDATE cms_tenants SET deleted_at = ${bind(CLAIMED)} WHERE ${isOver(bind, tenant, end)}`)}`
    if (changes === 0) return
  }
  await revalidateSite(db, tenant)
  await deleteBlobs(options, tenant)
  const storage = useStorage("data")
  for (const key of await storage.getKeys(`cms:search:${encodeURIComponent(tenant)}:`)) await storage.removeItem(key)
  await forgetExports(tenant)
  const deletes = SITE_TABLES.map(({ name }) => emptied(name, tenant, end))
  for (const step of deletes) {
    signal?.throwIfAborted()
    await db.run`${step}`
  }
  await unlocked(() =>
    db.batch([
      db.run`${lockSite(tenant)}`,
      ...deletes.map((step) => db.run`${step}`),
      db.run`${note(tenant, plan, now, end)}`,
      db.run`${statement((bind) => `DELETE FROM cms_tenants WHERE ${isOver(bind, tenant, end)}`)}`,
    ]),
  )
}

/** The body of `cms:purge`: asks for the export a deleted site lacks, and removes the sites past their days of grace. A site that fails is logged and left to the next run. */
export async function purgeTenants(options: PurgeOptions): Promise<void> {
  const { db, log, signal, now = new Date() } = options
  const rows = await db.sql<{
    id: string
    plan: string
    deleted_at: unknown
  }>`SELECT id, plan, deleted_at FROM cms_tenants WHERE status = 'deleting' AND deleted_at IS NOT NULL ORDER BY deleted_at, id`
  for (const row of rows) {
    if (signal?.aborted) return
    if (row.id === BASE_TENANT || listedTenantId(row.id)) continue
    try {
      await purgeTenant(options, row, now)
    } catch (error) {
      log.error(error, `cms: site ${JSON.stringify(row.id)} could not be removed; the next cms:purge goes on with it`)
    }
  }
}
