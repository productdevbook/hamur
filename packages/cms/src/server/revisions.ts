import type { ContentEntry } from "@hamur/content"
import type { Database } from "@hamur/db"
import { createError, type CursorPage } from "hamur/server"
import { ownFields } from "../body.ts"
import type { EntryContent } from "./differences.ts"
import { listed } from "./media-usage.ts"
import { FILE_HASH, formFields, mergeRows } from "./mixed.ts"
import { iso, readJson, statement, type Bind, type Dialect, type EntryStatus } from "./publish.ts"

/** The rows one page of the list holds. */
export const REVISION_PAGE = 50

/** An entry whose revisions are read; `file` is the file entry under its row. */
export interface RevisedEntry {
  tenant: string
  collection: string
  id: string
  file?: ContentEntry | undefined
}

/** One version of an entry, as the list shows it. */
export interface StoredRevision {
  version: number
  /** What made it, as the audit log names it; `null` for a version written without a row there. */
  action: string | null
  /** Set for a save that restored this version. */
  revision?: number
  /** The ids of the other members whose changes of the body the save stored. */
  with?: string[]
  /** Set for a delete that dropped the edit of a file entry. */
  edit?: true
  status: EntryStatus
  author: string | null
  at: string
}

/** The `status` of the row a revision holds, in the dialect's JSON syntax. */
function statusIn(dialect: Dialect): string {
  if (dialect === "postgres") return "r.entry->>'status'"
  if (dialect === "mysql") return "JSON_UNQUOTE(JSON_EXTRACT(r.entry, '$.status'))"
  return "json_extract(r.entry, '$.status')"
}

/** Its `created_at`, only ever compared with another. */
const createdIn = (dialect: Dialect): string =>
  dialect === "postgres" ? "CAST(r.entry->>'created_at' AS timestamptz)" : "JSON_EXTRACT(r.entry, '$.created_at')"

/**
 * The condition on `cms_revisions r` of the revisions of the entry. Those of an entry deleted for good stay for a while, and one made
 * again under its id goes on from their versions without being that entry; the edits of a file entry are all of one.
 */
function revisionsOf(bind: Bind, dialect: Dialect, { tenant, collection, id, file }: RevisedEntry): string {
  const key = () => `r.tenant_id = ${bind(tenant)} AND r.collection = ${bind(collection)} AND r.entry_id = ${bind(id)}`
  const own = key()
  return file
    ? own
    : `${own} AND ${createdIn(dialect)} = (SELECT ${createdIn(dialect)} FROM cms_revisions r WHERE ${key()} ORDER BY r.version DESC LIMIT 1)`
}

/** The `cursor` of the list, the version of the last row of a page. */
function versionAfter(cursor: string): number | undefined {
  if (cursor === "") return undefined
  const version = Number(cursor)
  if (!Number.isSafeInteger(version) || version < 1)
    throw createError({ status: 400, message: "cursor must be a cursor this API returned" })
  return version
}

/** One page of the versions of an entry, the newest first. */
export async function listRevisions(
  db: Database,
  entry: RevisedEntry,
  cursor: string = "",
): Promise<CursorPage<StoredRevision>> {
  const after = versionAfter(cursor)
  const rows = await db.sql<{
    version: number | string
    status: EntryStatus
    author: string | null
    created_at: string | Date
  }>`${statement(
    (bind, dialect) =>
      `SELECT r.version, ${statusIn(dialect)} AS status, r.author, r.created_at FROM cms_revisions r WHERE ${revisionsOf(bind, dialect, entry)}${after === undefined ? "" : ` AND r.version < ${bind(after)}`} ORDER BY r.version DESC LIMIT ${REVISION_PAGE + 1}`,
  )}`
  const page = rows.slice(0, REVISION_PAGE)
  // The audit row of a write has its time, and the log is indexed by time, not by entry. A write that did the sweep's publish too has two, its own last.
  const audited = page.length
    ? await db.sql<{ version: number | string; action: string; detail: unknown }>`${statement(
        (bind) =>
          `SELECT version, action, detail FROM cms_audit WHERE tenant_id = ${bind(entry.tenant)} AND at IN (${page.map(({ created_at }) => bind(new Date(created_at))).join(", ")}) AND collection = ${bind(entry.collection)} AND entry_id = ${bind(entry.id)} ORDER BY id`,
      )}`
    : []
  const actions = new Map(audited.map((row) => [Number(row.version), row]))
  return {
    items: page.map(({ version, status, author, created_at }): StoredRevision => {
      const row = actions.get(Number(version))
      const detail = (readJson(db.dialect, row?.detail) ?? {}) as {
        revision?: number
        with?: string[]
        edit?: true
      }
      return {
        version: Number(version),
        action: row?.action ?? null,
        ...(detail.revision === undefined ? {} : { revision: detail.revision }),
        ...(detail.with === undefined ? {} : { with: detail.with }),
        ...(detail.edit === undefined ? {} : { edit: true }),
        status,
        author,
        at: iso(created_at)!,
      }
    }),
    nextCursor: rows.length > REVISION_PAGE ? String(page.at(-1)!.version) : null,
  }
}

/** What an editor changes of the file entry `file`. */
export const fileContent = (file: ContentEntry): EntryContent => ({
  path: (file as { path?: string }).path ?? null,
  data: formFields(file),
  body: (file as { body?: unknown }).body ?? null,
})

/** The content of one version of an entry, over the file entry as it is now when it has one; `undefined` for a version it has not. */
export async function readRevision(
  db: Database,
  entry: RevisedEntry,
  version: number,
): Promise<EntryContent | undefined> {
  const row = await db.first<{ entry: unknown }>`${statement(
    (bind, dialect) =>
      `SELECT r.entry FROM cms_revisions r WHERE ${revisionsOf(bind, dialect, entry)} AND r.version = ${bind(version)}`,
  )}`
  if (!row) return undefined
  const { path, data, body } = readJson(db.dialect, row.entry) as {
    path: string | null
    data: Record<string, unknown> | null
    body: unknown
  }
  const { [FILE_HASH]: _, ...fields } = data ?? {}
  if (!entry.file) return { path, data: ownFields(fields), body: body ?? null }
  const edit = {
    id: entry.id,
    ...(path === null ? {} : { path }),
    data: fields,
    ...(body === null || body === undefined ? {} : { body }),
    hidden: false,
  }
  const merged = mergeRows(entry.collection, [entry.file], [edit])[0]!
  return { ...fileContent(merged), data: formFields(merged, edit) }
}

/** The names of the media files `ids` of `tenant` by their ids, with those in the trash marked; one that is gone is left out. */
export async function mediaNames(db: Database, tenant: string, ids: readonly string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map()
  const rows = await db.sql<{ id: string; name: string; trashed_at: unknown }>`${statement(
    (bind, dialect) =>
      `SELECT id, name, trashed_at FROM cms_media WHERE tenant_id = ${bind(tenant)} AND status = 'ready' AND id IN (${listed(bind, dialect, ids)})`,
  )}`
  return new Map(
    rows.map(({ id, name, trashed_at }) => [
      id,
      trashed_at === null || trashed_at === undefined ? name : `${name} (in the trash)`,
    ]),
  )
}
