import type { Database } from "@hamur/db"
import type { EntityData, EntityRef, EntitySource, HamurEvent } from "hamur/server"
import { createTableSource } from "hamur/server/internal"
import type { AdminRole } from "./admin/types.ts"
import type { MixedFiles } from "./mixed-files.ts"
import { entryRef } from "./menus.ts"

export interface FactsOptions {
  database(): Database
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

  async function entry(site: EntityRef<"Cms::Tenant">, uid: string): Promise<EntityData<"Cms::Entry"> | undefined> {
    const ref = entryRef(uid)
    if (!ref) return undefined
    const { collection, id } = ref
    const row = await database().first<{
      author: string | null
      status: string
    }>`SELECT author, status FROM cms_entries WHERE tenant_id = ${site.id} AND collection = ${collection} AND id = ${id}`
    if (!row) {
      if (!files?.collections.includes(collection)) return undefined
      if (!(await files.files(collection)).some((file) => file.id === id)) return undefined
    }
    const author = row?.author ?? undefined
    return {
      id: uid,
      attrs: {
        tenant: site,
        collection,
        id,
        status: row?.status ?? "published",
        ...(author === undefined ? {} : { author: { type: "Cms::User", id: author } }),
      },
      parents: [site],
    }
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
          const row = await database().first<{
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
      database,
      (ids, { event }) => {
        const site = siteOf(event)
        return present(ids.map((uid) => entry(site, uid)))
      },
    ),
    media(ids, { event }) {
      const site = siteOf(event)
      return present(
        ids.map(async (id) => {
          const row = await database().first`SELECT id FROM cms_media WHERE tenant_id = ${site.id} AND id = ${id}`
          return row ? { id, attrs: { tenant: site }, parents: [site] } : undefined
        }),
      )
    },
  }
}
