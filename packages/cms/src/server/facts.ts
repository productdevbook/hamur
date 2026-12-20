import type { Database } from "@hamur/db"
import type { EntityData, EntityRef, EntitySource, HamurEvent } from "hamur/server"
import { createTableSource } from "hamur/server/internal"
import type { AdminRole } from "./admin/types.ts"
import { D1_MAX_VALUES } from "./d1.ts"
import type { MixedFiles } from "./mixed-files.ts"
import { entryRef } from "./menus.ts"
import { statement } from "./publish.ts"
import { sharedOf } from "./shared.ts"

export interface FactsOptions {
  /** The database of `tenant`, the shared one without it. */
  database(tenant?: string): Database
  /** The id of the signed-in user, `undefined` without a session. */
  user(event: HamurEvent): Promise<string | undefined>
  tenant(event: HamurEvent): string
  /** The file entries, which no row of `cms_entries` says until someone edits them. */
  files?: MixedFiles
}

export interface CmsFacts {
  principal(event: HamurEvent): Promise<EntityRef | null>
  /** A user is one on the sites the user is a member of. */
  users: EntitySource<"Cms::User">
  /** Loaded from the row or file, and for `authorizedWhere` the columns `readableDrafts` gives its table. */
  entries: EntitySource<"Cms::Entry">
  media: EntitySource<"Cms::Media">
}

const present = async <T>(found: Array<Promise<T | undefined>>) =>
  (await Promise.all(found)).flatMap((item) => (item === undefined ? [] : [item]))

/** What the policies of the CMS read: the principal and the entities of the request's site, from the CMS tables as they are now. */
export function createFacts({ database, user, tenant, files }: FactsOptions): CmsFacts {
  const siteOf = (event: HamurEvent): EntityRef<"Cms::Tenant"> => ({ type: "Cms::Tenant", id: tenant(event) })

  /** The entries of one collection: one statement for as many ids as D1 binds. */
  async function entries(
    site: EntityRef<"Cms::Tenant">,
    collection: string,
    ids: readonly string[],
  ): Promise<EntityData<"Cms::Entry">[]> {
    const rows = new Map<string, { author: string | null; status: string }>()
    const size = D1_MAX_VALUES - 2
    for (let from = 0; from < ids.length; from += size) {
      const found = await database(site.id).sql<{ id: string; author: string | null; status: string }>`${statement(
        (bind) =>
          `SELECT id, author, status FROM cms_entries WHERE tenant_id = ${bind(site.id)} AND collection = ${bind(collection)} AND id IN (${ids
            .slice(from, from + size)
            .map((id) => bind(id))
            .join(", ")})`,
      )}`
      for (const row of found) rows.set(row.id, row)
    }
    const inFiles =
      rows.size < ids.length && files?.collections.includes(collection)
        ? new Set((await files.files(collection)).map(({ id }) => id))
        : undefined
    return ids.flatMap((id) => {
      const row = rows.get(id)
      if (!row && !inFiles?.has(id)) return []
      const author = row?.author ?? undefined
      return {
        id: `${collection}/${id}`,
        attrs: {
          tenant: site,
          collection,
          id,
          status: row?.status ?? "published",
          ...(author === undefined ? {} : { author: { type: "Cms::User", id: author } }),
        },
        parents: [site],
      }
    })
  }

  return {
    async principal(event) {
      const id = await user(event)
      return id === undefined ? null : { type: "Cms::User", id }
    },
    users(ids, { event }) {
      const site = siteOf(event)
      return present(
        ids.map(async (id) => {
          const row = await sharedOf(database(site.id)).first<{
            role: AdminRole
          }>`SELECT role FROM cms_memberships WHERE tenant_id = ${site.id} AND user_id = ${id}`
          return row ? { id, attrs: { tenant: site, role: row.role } } : undefined
        }),
      )
    },
    entries: createTableSource<"Cms::Entry">(
      {
        table: "cms_entries",
        id: "uid",
        attributes: { tenant: "tenant_id", collection: "collection", id: "id", author: "author", status: "status" },
        parents: { tenant_id: "Cms::Tenant" },
      },
      () => database(),
      async (uids, { event }) => {
        const site = siteOf(event)
        const byCollection = new Map<string, string[]>()
        for (const uid of uids) {
          const ref = entryRef(uid)
          if (!ref) continue
          const ids = byCollection.get(ref.collection)
          if (ids) ids.push(ref.id)
          else byCollection.set(ref.collection, [ref.id])
        }
        return (await Promise.all([...byCollection].map(([collection, ids]) => entries(site, collection, ids)))).flat()
      },
    ),
    media(ids, { event }) {
      const site = siteOf(event)
      return present(
        ids.map(async (id) => {
          const row = await database(site.id)
            .first`SELECT id FROM cms_media WHERE tenant_id = ${site.id} AND id = ${id}`
          return row ? { id, attrs: { tenant: site }, parents: [site] } : undefined
        }),
      )
    },
  }
}
