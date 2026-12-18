import { authorizedWhere, type HamurEvent, type SqlFragment } from "hamur/server"
import { sqlFragment } from "hamur/server/internal"
import { statement } from "./publish.ts"

/**
 * The condition on `cms_entries` of the rows of `tenant`, the request's site, in `collections` that the request's user may do
 * `cms:readDrafts` on: what the policies say of an `Entry`, so a list holds no row that opening it would refuse. A policy without
 * an SQL form throws, as `authorizedWhere` does.
 */
export async function readableDrafts(
  event: HamurEvent,
  tenant: string,
  collections: readonly string[],
): Promise<SqlFragment> {
  const groups = new Map<string, { allowed: SqlFragment; names: string[] }>()
  const conditions = await Promise.all(
    collections.map((collection) =>
      authorizedWhere(event, "cms:readDrafts", "Entry", { context: { collection }, alias: "e" }),
    ),
  )
  for (const [index, allowed] of conditions.entries()) {
    // One condition for the collections it is the same for: D1 binds at most 100 values.
    const key = JSON.stringify(allowed[sqlFragment]("sqlite", 1), (_key, value: unknown) =>
      typeof value === "bigint" ? `${value}n` : value,
    )
    const group = groups.get(key) ?? { allowed, names: [] }
    group.names.push(collections[index]!)
    groups.set(key, group)
  }
  return statement((bind, dialect, splice) => {
    const uid = dialect === "mysql" ? "CONCAT(collection, '/', id)" : "collection || '/' || id"
    const of = ({ allowed, names }: { allowed: SqlFragment; names: string[] }) =>
      `(collection, id) IN (SELECT e.collection, e.id FROM (SELECT tenant_id, collection, id, author, status, ${uid} AS uid FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection IN (${names.map(bind).join(", ")})) AS e WHERE ${splice(allowed)})`
    return groups.size ? `(${[...groups.values()].map(of).join(" OR ")})` : "(1 = 0)"
  })
}
