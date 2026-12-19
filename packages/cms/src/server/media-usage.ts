import type { SqlFragment } from "hamur/server"
import { statement, type Bind, type Dialect } from "./publish.ts"

const MEDIA_ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g

/** Every id in the JSON of `content` that may be a media file's: a media field's value, or one inside a media URL of the text. */
export const mediaIdsOf = (content: unknown): string[] => [
  ...new Set((JSON.stringify(content) ?? "").match(MEDIA_ID) ?? []),
]

/** The strings of a JSON array bound as one value, as rows of one column. */
export function listed(bind: Bind, dialect: Dialect, values: readonly string[]): string {
  const json = JSON.stringify(values)
  if (dialect === "postgres") return `SELECT jsonb_array_elements_text(CAST(CAST(${bind(json)} AS text) AS jsonb))`
  if (dialect === "mysql")
    return `SELECT named.id FROM JSON_TABLE(CAST(${bind(json)} AS JSON), '$[*]' COLUMNS (id varchar(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PATH '$')) named`
  return `SELECT value FROM json_each(${bind(json)})`
}

/** The counter of the bytes a site's media library holds, as SQL. */
export const METRIC = "'media_bytes'"

/** The site's counter row, locked until the batch ends, so every media write of one site runs after the other. */
export const lockUsage = (tenant: string): SqlFragment =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_usage (tenant_id, metric, value) VALUES (${bind(tenant)}, ${METRIC}, 0) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE value = cms_usage.value" : "ON CONFLICT (tenant_id, metric) DO UPDATE SET value = cms_usage.value"}`,
  )

/**
 * The statements of an entry's write that make `cms_media_usage` name the files of `content`, its fields and body, for the row
 * `writeId` wrote: a write another one beat changes nothing. Only files of the entry's own site are named.
 */
export function usageOf(
  dialect: Dialect,
  entry: { tenant: string; collection: string; id: string; writeId: string },
  content: unknown,
): SqlFragment[] {
  const written = (bind: Bind) =>
    `e.tenant_id = ${bind(entry.tenant)} AND e.collection = ${bind(entry.collection)} AND e.id = ${bind(entry.id)} AND e.write_id = ${bind(entry.writeId)}`
  const clear = statement(
    (bind) =>
      `DELETE FROM cms_media_usage WHERE tenant_id = ${bind(entry.tenant)} AND collection = ${bind(entry.collection)} AND entry_id = ${bind(entry.id)} AND EXISTS (SELECT 1 FROM cms_entries e WHERE ${written(bind)})`,
  )
  const ids = mediaIdsOf(content)
  if (!ids.length) return [clear]
  const add = statement(
    (bind) =>
      `INSERT INTO cms_media_usage (tenant_id, media_id, collection, entry_id) SELECT m.tenant_id, m.id, e.collection, e.id FROM cms_entries e JOIN cms_media m ON m.tenant_id = e.tenant_id AND m.status = 'ready' WHERE ${written(bind)} AND m.id IN (${listed(bind, dialect, ids)})`,
  )
  // The lock of the media writes first, so one of them waits for this save and sees what it names. On MySQL, which locks the rows an
  // INSERT ... SELECT reads, the two, or two saves, would deadlock without it. SQLite runs one write at a time.
  return dialect === "sqlite" ? [clear, add] : [lockUsage(entry.tenant), clear, add]
}

/** Drops the usage of an entry that is gone, in the batch that deleted it. */
export const dropUsage = (tenant: string, collection: string, id: string): SqlFragment =>
  statement(
    (bind) =>
      `DELETE FROM cms_media_usage WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)} AND NOT EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)})`,
  )
