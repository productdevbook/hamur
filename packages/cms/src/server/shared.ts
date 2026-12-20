import type { Database } from "@hamur/db"
import type { CmsIsolation } from "../types.ts"

const shared = new WeakMap<Database, Database>()

/**
 * The database of `cms.connection`, which alone holds the sites, their domains, members and invites, what they use of `users` and
 * `requests`, and the audit rows of those; `db` itself unless it holds the rows of one site.
 */
export const sharedOf = (db: Database): Database => shared.get(db) ?? db

/** `db` as the database of one site, beside the `common` one. */
export function siteDatabase(db: Database, common: Database): Database {
  shared.set(db, common)
  return db
}

/** Where the rows of each site this instance was asked for are, unbounded: one dropped would be read in the wrong database. */
const isolations = new Map<string, CmsIsolation>()

export const noteIsolation = (tenant: string, isolation: CmsIsolation): void => void isolations.set(tenant, isolation)

/** Where the rows of `tenant` are, `undefined` for a site whose row was not read yet. */
export const isolationOf = (tenant: string): CmsIsolation | undefined => isolations.get(tenant)
