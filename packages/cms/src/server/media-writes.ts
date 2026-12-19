import type { Database } from "@hamur/db"
import { enqueue, revalidateTag, useLogger, type SqlFragment, type TaskName } from "hamur/server"
import { mediaTag, missingMediaTag } from "./cache-tags.ts"
import { bindAs, statement, type Bind, type Dialect } from "./publish.ts"
import type { AskRebuild } from "./rebuild.ts"

/** One change of the media library of a tenant, for `cms:announce`. */
export interface MediaAnnouncement {
  tenant: string
  /** The `write_id` of the change's row in `cms_media_writes`. */
  media: string
}

/** A change of a file pages may show. */
export interface MediaChange {
  /** The condition on the row as it is before the change under which the change shows on a page. */
  shows(bind: Bind, dialect: Dialect): string
}

/** Whether `column` holds another value than `value`, where null is a value. */
export const differs = (bind: Bind, dialect: Dialect, column: string, value: string | number | null): string =>
  dialect === "mysql"
    ? `NOT (${column} <=> ${bind(value)})`
    : `${column} ${dialect === "postgres" ? "IS DISTINCT FROM" : "IS NOT"} ${bind(value)}`

/**
 * The statement of a change's batch that keeps it in `cms_media_writes` until it is announced, for the file `guard` finds before the change.
 * It owes a rebuild when the change shows and an entry names the file; a later change keeps what an earlier one owes.
 */
export const unannounced = (
  writeId: string,
  { shows }: MediaChange,
  guard: (bind: Bind, dialect: Dialect) => string,
): SqlFragment =>
  statement((bind, dialect) => {
    const used =
      "EXISTS (SELECT 1 FROM cms_media_usage u WHERE u.tenant_id = cms_media.tenant_id AND u.media_id = cms_media.id)"
    const given = (column: string) => (dialect === "mysql" ? `VALUES(${column})` : `excluded.${column}`)
    const conflict = dialect === "mysql" ? "ON DUPLICATE KEY UPDATE" : "ON CONFLICT (tenant_id) DO UPDATE SET"
    return `INSERT INTO cms_media_writes (tenant_id, write_id, rebuild) SELECT tenant_id, ${bindAs(bind, dialect, writeId, "text")}, CASE WHEN (${shows(bind, dialect)}) AND ${used} THEN 1 ELSE 0 END FROM cms_media WHERE ${guard(bind, dialect)} ${conflict} write_id = ${given("write_id")}, rebuild = CASE WHEN ${given("rebuild")} = 1 THEN 1 ELSE cms_media_writes.rebuild END`
  })

/** Hands the committed change of the file `id` to `cms:announce`; a queue that refuses it is logged, and the sweep of `cms:due` announces it. */
export async function announced(
  { tenant, announce }: { tenant: string; announce?(announcement: MediaAnnouncement): Promise<void> },
  id: string,
  media: string,
): Promise<void> {
  try {
    await (announce ?? ((payload) => enqueue("cms:announce" as TaskName, payload as never)))({ tenant, media })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: media file ${id} of site ${tenant} was changed but not announced; the next sweep announces it`,
      )
  }
}

/** Drops the cached answers that asked for a file the library did not have, now that the upload `id` is one. */
export async function announceUpload(tenant: string, id: string): Promise<void> {
  try {
    await revalidateTag(missingMediaTag(tenant), { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: the cached pages of site ${tenant} that miss media file ${id} could not be dropped`)
  }
}

/**
 * Drops every cached answer that read the library of the tenant, then the change's row, unless a later change has taken it. A rebuild is
 * asked for while the row is there and owes one, so a change announced before, or taken over, asks for none.
 */
export async function announceMedia(
  db: Database,
  { tenant, media }: MediaAnnouncement,
  rebuild?: AskRebuild,
): Promise<void> {
  await revalidateTag(mediaTag(tenant), { mode: "expire" })
  const row =
    rebuild &&
    (await db.first<{
      rebuild: number | string
    }>`SELECT rebuild FROM cms_media_writes WHERE tenant_id = ${tenant} AND write_id = ${media}`)
  const owed = Number(row?.rebuild ?? 0) === 1
  if (owed) await rebuild?.ask()
  await db.run`DELETE FROM cms_media_writes WHERE tenant_id = ${tenant} AND write_id = ${media}`
  if (owed) await rebuild?.post?.()
}
