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

/** The condition of `draftsReader` for `collections`. */
export const readableDrafts = async (
  event: HamurEvent,
  tenant: string,
  collections: readonly string[],
): Promise<SqlFragment> => (await draftsReader(event, tenant))(collections)
