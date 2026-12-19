import type { Database } from "@hamur/db"
import type { SqlFragment } from "hamur/server"
import { BASE_TENANT } from "hamur/server/internal"
import { countMembers } from "./admin/invites.ts"
import { countUsage, heldBySite } from "./media.ts"
import { statement } from "./publish.ts"
import {
  COUNTED,
  countedBatch,
  countEntries,
  dayOf,
  limitIn,
  requestsOn,
  type Counter,
  type PlanLimits,
} from "./usage.ts"

/** The sites one statement reads. */
const PAGE = 50
const DAY = 86_400_000
/** The days a site's counts of requests are kept. */
const KEPT_DAYS = 400

export interface RecountOptions {
  db: Database
  limits: PlanLimits
  /** The ids of `site.tenants`. */
  listed: readonly string[]
  log: { error(error: unknown, message: string): void }
  now?: Date
  signal?: AbortSignal
}

interface Site {
  id: string
  /** Unset for a site of the app's config. */
  plan?: string
}

/** Each counter of rows: what it is by the rows, for the sites of a list, and the statement that sets it for one. */
const COUNTERS: ReadonlyArray<{
  metric: Counter
  held(list: string): string
  count(tenant: string): SqlFragment
}> = [
  {
    metric: "entries",
    held: (list) =>
      `SELECT tenant_id, COUNT(*) AS value FROM cms_entries WHERE tenant_id IN (${list}) AND ${COUNTED} GROUP BY tenant_id`,
    count: countEntries,
  },
  {
    metric: "users",
    held: (list) =>
      `SELECT tenant_id, COUNT(*) AS value FROM cms_memberships WHERE tenant_id IN (${list}) GROUP BY tenant_id`,
    count: countMembers,
  },
  { metric: "media_bytes", held: heldBySite, count: countUsage },
]

/** The sites of the app's config, then those made at run time by id, a page at a time; with `deleting` those that wait for their removal too. */
export async function* pagesOf(
  db: Database,
  listed: readonly string[],
  { deleting = false }: { deleting?: boolean } = {},
): AsyncGenerator<Site[]> {
  const own = [BASE_TENANT, ...listed]
  for (let at = 0; at < own.length; at += PAGE) yield own.slice(at, at + PAGE).map((id) => ({ id }))
  for (let after = ""; ;) {
    const rows = await db.sql<{
      id: string
      plan: string
    }>`${statement(
      (bind) =>
        `SELECT id, plan FROM cms_tenants WHERE id > ${bind(after)}${deleting ? "" : " AND status <> 'deleting'"} ORDER BY id LIMIT ${PAGE}`,
    )}`
    const made = rows.filter(({ id }) => !own.includes(id))
    if (made.length) yield made
    if (rows.length < PAGE) return
    after = rows.at(-1)!.id
  }
}

type Row = { tenant_id: string; value: number | string }

const byTenant = (rows: Row[]) => new Map(rows.map(({ tenant_id, value }) => [tenant_id, Number(value)]))

/**
 * Sets each counter of rows that is not what the rows are to what they are, as after writes of a version that did not count. The counters
 * of a page of sites are compared in one read, and one that differs is counted again alone, under its lock; a count that so reaches 80 or
 * 100 % of its limit is told like any other. Then drops the counts of requests older than `KEPT_DAYS`. A page or a site that fails is
 * logged and left to the next run.
 */
export async function recountUsage({
  db,
  limits,
  listed,
  log,
  now = new Date(),
  signal,
}: RecountOptions): Promise<void> {
  const kept = requestsOn(dayOf(now.getTime() - KEPT_DAYS * DAY))
  for await (const page of pagesOf(db, listed)) {
    if (signal?.aborted) return
    const listOf = (bind: (value: string) => string) => page.map(({ id }) => bind(id)).join(", ")
    try {
      for (const { metric, held, count } of COUNTERS) {
        const rows = byTenant(await db.sql<Row>`${statement((bind) => held(listOf(bind)))}`)
        const stored = byTenant(
          await db.sql<Row>`${statement(
            (bind) =>
              `SELECT tenant_id, value FROM cms_usage WHERE tenant_id IN (${listOf(bind)}) AND metric = ${bind(metric)}`,
          )}`,
        )
        for (const { id, plan } of page) {
          if ((rows.get(id) ?? 0) === (stored.get(id) ?? 0)) continue
          if (signal?.aborted) return
          const limit = plan === undefined ? undefined : limitIn(limits, { id, plan }, metric)
          try {
            await countedBatch(db, { tenant: id, metric, limit, count: count(id) }, [])
          } catch (error) {
            log.error(
              error,
              `cms: the ${metric} of site ${JSON.stringify(id)} could not be counted; the next cms:purge counts them`,
            )
          }
        }
      }
      await db.run`${statement(
        (bind) =>
          `DELETE FROM cms_usage WHERE tenant_id IN (${listOf(bind)}) AND metric LIKE 'requests:%' AND metric < ${bind(kept)}`,
      )}`
    } catch (error) {
      log.error(
        error,
        `cms: the usage of the sites from ${JSON.stringify(page[0]!.id)} to ${JSON.stringify(page.at(-1)!.id)} could not be counted; the next cms:purge counts it`,
      )
    }
  }
}
