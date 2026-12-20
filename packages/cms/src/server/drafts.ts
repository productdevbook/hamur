import type { Database } from "@hamur/db"
import { authorizedWhere, type HamurEvent, type SqlFragment } from "hamur/server"
import { scopesOf } from "./admin/access.ts"
import { statement } from "./publish.ts"

/**
 * Writes the condition on `cms_entries` of the rows of `tenant`, the request's site, in some collections that the request's user may do
 * `Cms::readDrafts` on, the question the entry's own page asks: a list holds no row that opening it would refuse. No row without a
 * signed-in user.
 */
export async function draftsReader(
  event: HamurEvent,
  tenant: string,
): Promise<(collections: readonly string[]) => SqlFragment> {
  const allowed = await authorizedWhere(event, "Cms::readDrafts", "Cms::Entry", {
    alias: "e",
    context: scopesOf(event),
  })
  return (collections) =>
    statement((bind, dialect, splice) => {
      if (!collections.length) return "(1 = 0)"
      const uid = dialect === "mysql" ? "CONCAT(collection, '/', id)" : "collection || '/' || id"
      return `(collection, id) IN (SELECT e.collection, e.id FROM (SELECT tenant_id, collection, id, author, status, ${uid} AS uid FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection IN (${collections.map(bind).join(", ")})) AS e WHERE ${splice(allowed)})`
    })
}

/**
 * Whether `tenant` keeps a document that the request's user may not `Cms::readDrafts`: an entry, or a revision of one that is deleted, which
 * is asked as a draft without an author.
 */
export async function hidesDrafts(event: HamurEvent, db: Database, tenant: string): Promise<boolean> {
  const allowed = await authorizedWhere(event, "Cms::readDrafts", "Cms::Entry", {
    alias: "e",
    context: scopesOf(event),
  })
  const hidden = await db.first`${statement((bind, dialect, splice) => {
    const uid = (id: string) => (dialect === "mysql" ? `CONCAT(collection, '/', ${id})` : `collection || '/' || ${id}`)
    const entries = `SELECT tenant_id, collection, id, author, status, ${uid("id")} AS uid FROM cms_entries WHERE tenant_id = ${bind(tenant)}`
    const deleted = `SELECT tenant_id, collection, entry_id AS id, NULL AS author, 'draft' AS status, ${uid("entry_id")} AS uid FROM cms_revisions WHERE tenant_id = ${bind(tenant)} AND (collection, entry_id) NOT IN (SELECT collection, id FROM cms_entries WHERE tenant_id = ${bind(tenant)})`
    return `SELECT e.id FROM (${entries} UNION ALL ${deleted}) AS e WHERE CASE WHEN ${splice(allowed)} THEN 1 ELSE 0 END = 0 LIMIT 1`
  })}`
  return hidden !== undefined
}

/** The condition of `draftsReader` for `collections`. */
export const readableDrafts = async (
  event: HamurEvent,
  tenant: string,
  collections: readonly string[],
): Promise<SqlFragment> => (await draftsReader(event, tenant))(collections)
