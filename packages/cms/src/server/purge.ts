import type { Database } from "@hamur/db"
import { revalidateTag, useStorage } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import { unlocked, lockSite } from "./admin/domains.ts"
import { collectionTag, mediaTag, menusTag, missingMediaTag, settingsTag } from "./cache-tags.ts"
import { askExport, exportSince, forgetExports, type SiteExports } from "./export.ts"
import { CLAIMED, graceEnd, removalBegan } from "./grace.ts"
import { tenantBlobPath } from "./keys.ts"
import { bindAs, bindJson, statement, timeOf, type Bind } from "./publish.ts"
import { keyOf, SITE_TABLES, type SiteTable } from "./site-tables.ts"

/** The folders of a site in the blob store that go before its archive, every other blob the CMS writes; an app may keep its own beside them. */
const FOLDERS = [".media", "search"]
/** The rows one statement deletes, and those of a table whose rows hold documents. */
const CHUNK = 500
const LARGE_CHUNK = 100

export interface PurgeOptions {
  db: Database
  exports: SiteExports
  /** `cms.tenancy.graceDays`. */
  graceDays: number
  log: { error(error: unknown, message: string): void; warn(message: string): void }
  now?: Date
  signal?: AbortSignal
}

const isOver = (bind: Bind, tenant: string, end: Date) =>
  `id = ${bind(tenant)} AND status = 'deleting' AND deleted_at <= ${bind(end)}`

/** Deletes the rows of `tenant` in a table, up to the key `last` when it is given, while the site is past its days of grace. */
const emptied = ({ name, key }: SiteTable, tenant: string, end: Date, last?: ReadonlyArray<string | number>) =>
  statement((bind) => {
    // MySQL takes the values in the order they are bound, so each is bound where it stands in the text
    const upTo = () => (last ? ` AND (${key.join(", ")}) <= (${last.map((value) => bind(value)).join(", ")})` : "")
    return `DELETE FROM ${name} WHERE tenant_id = ${bind(tenant)}${upTo()} AND EXISTS (SELECT 1 FROM cms_tenants WHERE ${isOver(bind, tenant, end)})`
  })

/** Empties a table of `tenant` a chunk of keys at a time, since a database may bound what one statement does. */
async function deleteRows({ db, signal }: PurgeOptions, table: SiteTable, tenant: string, end: Date): Promise<void> {
  const { name, key, large } = table
  const columns = key.join(", ")
  const size = large ? LARGE_CHUNK : CHUNK
  if (!key.length) await db.run`${emptied(table, tenant, end)}`
  while (key.length) {
    signal?.throwIfAborted()
    const rows = await db.sql<Record<string, unknown>>`${statement(
      (bind) => `SELECT ${columns} FROM ${name} WHERE tenant_id = ${bind(tenant)} ORDER BY ${columns} LIMIT ${size}`,
    )}`
    const last = rows.at(-1)
    if (!last) return
    const { changes } = await db.run`${emptied(table, tenant, end, keyOf(table, last))}`
    if (changes === 0 || rows.length < size) return
  }
}

/** What cached answers of the site read, so none of them is served to a later site of the same id. */
async function revalidateSite(db: Database, tenant: string): Promise<void> {
  const rows = await db.sql<{
    name: string
  }>`SELECT name FROM cms_collections WHERE tenant_id = ${tenant} UNION SELECT collection AS name FROM cms_entries WHERE tenant_id = ${tenant}`
  const tags = [settingsTag, menusTag, mediaTag, missingMediaTag].map((tagOf) => tagOf(tenant))
  for (const tag of [...tags, ...rows.map(({ name }) => collectionTag(tenant, name))])
    await revalidateTag(tag, { mode: "expire" })
}

async function deleteBlobs(
  { exports, signal }: PurgeOptions,
  tenant: string,
  folders: readonly string[],
): Promise<void> {
  const store = exports.store()
  for (const folder of folders) {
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

/** Keeps the id of the site, which no signup takes again. */
const retired = (tenant: string, now: Date, end: Date) =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_removed_tenants (id, removed_at) SELECT id, ${bindAs(bind, dialect, now, "timestamptz")} FROM cms_tenants WHERE ${isOver(bind, tenant, end)}`,
  )

/**
 * Removes a site that is past its days of grace, once its export is there: what its cached answers read, its rows in chunks, the files
 * they named, its archive, and last the row of `cms_tenants`, with what is left. Every step can run again, so the next run finishes
 * one that stopped anywhere. Its id stays in `cms_removed_tenants` and no signup takes it: tokens, sessions, links and rows of the app
 * that name it would be the next site's.
 */
async function purgeTenant(
  options: PurgeOptions,
  { id: tenant, plan, deleted_at }: { id: string; plan: string; deleted_at: unknown },
  now: Date,
): Promise<void> {
  const { db, exports, graceDays } = options
  const end = graceEnd(graceDays, now)
  const deletedAt = timeOf(deleted_at)
  if (!removalBegan(deleted_at)) {
    const made = await exportSince(exports, tenant, new Date(deletedAt), now)
    if (made !== "made") {
      if (deletedAt <= end.getTime())
        options.log.warn(
          `cms: site ${JSON.stringify(tenant)} was deleted ${graceDays} days ago or more and is kept, since it has no export; ${made === "pending" ? "one is being made" : "cms:export is asked for one again"}. The platform page can remove it without one`,
        )
      if (made === "missing") await askExport(exports, tenant, now)
      return
    }
    const { changes } =
      await db.run`${statement((bind) => `UPDATE cms_tenants SET deleted_at = ${bind(CLAIMED)} WHERE ${isOver(bind, tenant, end)}`)}`
    if (changes === 0) return
  }
  await revalidateSite(db, tenant)
  for (const table of SITE_TABLES) await deleteRows(options, table, tenant, end)
  await deleteBlobs(options, tenant, FOLDERS)
  const storage = useStorage("data")
  for (const key of await storage.getKeys(`cms:search:${encodeURIComponent(tenant)}:`)) await storage.removeItem(key)
  await deleteBlobs(options, tenant, ["exports"])
  await forgetExports(tenant)
  await unlocked(() =>
    db.batch([
      db.run`${lockSite(tenant)}`,
      ...SITE_TABLES.map((table) => db.run`${emptied(table, tenant, end)}`),
      db.run`${note(tenant, plan, now, end)}`,
      db.run`${retired(tenant, now, end)}`,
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
