import type { Database, Query } from "@hamur/db"
import { createError, type HamurEvent } from "hamur/server"
import { hasDomains } from "./admin/domains.ts"
import type { AdminDeps } from "./admin/types.ts"
import { statement } from "./publish.ts"
import { UNOWNED } from "./request.ts"
import { sharedOf, siteDatabase } from "./shared.ts"

export const READ_ONLY = "This site is suspended; the admin is read-only."

/** The statement of the database behind each one `whileActive` gave. */
const natives = new WeakMap<Query<unknown>, Query<unknown>>()

/**
 * Breaks the batch it ends while `tenant` is suspended, deleted or removed, since no membership has its status for a role: the one way
 * to stop a batch from inside on every dialect. It is the last statement, so it waits for no row a change of the status holds before the batch has its own.
 */
const refuses = (tenant: string) =>
  statement(
    (bind) =>
      `INSERT INTO cms_memberships (tenant_id, user_id, role, created_at) SELECT id, '', status, created_at FROM cms_tenants WHERE id = ${bind(tenant)} AND status IN ('suspended', 'deleting') UNION ALL SELECT id, '', 'removed', removed_at FROM cms_removed_tenants WHERE id = ${bind(tenant)}`,
  )

/** Throws what a write to `tenant` answers once the site is suspended, 403, or deleted or removed, 404 as at any host nobody owns. */
export async function refuseInactive(db: Database, tenant: string): Promise<void> {
  const common = sharedOf(db)
  const row = await common.first<{ status: string }>`SELECT status FROM cms_tenants WHERE id = ${tenant}`
  if (row?.status === "suspended") throw createError({ status: 403, message: READ_ONLY })
  if (
    row?.status === "deleting" ||
    (!row && (await common.first`SELECT id FROM cms_removed_tenants WHERE id = ${tenant}`))
  )
    throw createError({ status: 404, message: UNOWNED })
}

/**
 * `db` whose batches and single writes read the status of `tenant` with what they write, so none is committed once the site is suspended,
 * deleted or removed. The status of a site with a database of its own is in another one, so it is read right before each of them.
 */
export function whileActive(db: Database, tenant: string): Database {
  const common = sharedOf(db)
  const batch = async (queries: ReadonlyArray<Query<unknown>>): Promise<unknown[]> => {
    const own = queries.map((query) => natives.get(query) ?? query)
    if (common !== db) {
      await refuseInactive(common, tenant)
      return [...(await db.batch(own))]
    }
    try {
      const results: readonly unknown[] = await db.batch([...own, db.run`${refuses(tenant)}`])
      return results.slice(0, -1)
    } catch (error) {
      await refuseInactive(db, tenant)
      throw error
    }
  }
  const run: Database["run"] = (strings, ...values) => {
    const native = db.run(strings, ...values)
    type Result = Awaited<typeof native>
    let started: Promise<Result> | undefined
    const guarded: Query<Result> = {
      text: native.text,
      values: native.values,
      then(onfulfilled, onrejected) {
        started ??= batch([native]).then(([result]) => result as Result)
        return started.then(onfulfilled, onrejected)
      },
    }
    natives.set(guarded, native)
    return guarded
  }
  const guarded = { ...db, run, batch: batch as Database["batch"] }
  return common === db ? guarded : siteDatabase(guarded, whileActive(common, tenant))
}

/** `deps` for a write to the request's site: a site made at run time is written through `whileActive`. */
export function writeDeps(event: HamurEvent, deps: AdminDeps): AdminDeps {
  if (!hasDomains(event, deps)) return deps
  const tenant = deps.tenant(event)
  return { ...deps, db: () => whileActive(deps.db(), tenant) }
}

/** The refusal of a write to the request's site before anything of it is read; the batch asks again. */
export async function refuseSuspended(event: HamurEvent, deps: AdminDeps): Promise<void> {
  if (hasDomains(event, deps)) await refuseInactive(deps.db(), deps.tenant(event))
}
