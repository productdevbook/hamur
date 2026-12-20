import type { Database } from "@hamur/db"
import type { SqlFragment } from "hamur/server"
import { BASE_TENANT } from "hamur/server/internal"
import type { CmsIsolation } from "../types.ts"
import { countMembers } from "./admin/invites.ts"
import { countUsage, heldBySite } from "./media.ts"
import { statement } from "./publish.ts"
import { sharedOf } from "./shared.ts"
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
  /** Whether its entries and media are in a database of its own. */
  isOwn?: boolean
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

/** The sites of the app's config, then those made at run time by id, a page at a time; a deleted one is left to its removal. */
async function* pagesOf(db: Database, listed: readonly string[]): AsyncGenerator<Site[]> {
  const own = [BASE_TENANT, ...listed]
  for (let at = 0; at < own.length; at += PAGE) yield own.slice(at, at + PAGE).map((id) => ({ id }))
  for (let after = ""; ;) {
    const rows = await db.sql<{
      id: string
      plan: string
      isolation: CmsIsolation
    }>`SELECT id, plan, isolation FROM cms_tenants WHERE id > ${after} AND status <> 'deleting' ORDER BY id LIMIT ${PAGE}`
    const made = rows
      .filter(({ id }) => !own.includes(id))
      .map(({ id, plan, isolation }) => ({ id, plan, isOwn: isolation === "database" }))
    if (made.length) yield made
    if (rows.length < PAGE) return
    after = rows.at(-1)!.id
  }
}

type Row = { tenant_id: string; value: number | string }

const byTenant = (rows: Row[]) => new Map(rows.map(({ tenant_id, value }) => [tenant_id, Number(value)]))

/** Sets the counters of `metrics` the rows of `page` in `db` do not bear out to what they are. */
async function recount(
  { db, limits, log, signal }: Omit<RecountOptions, "listed">,
  page: readonly Site[],
  metrics: readonly Counter[],
): Promise<void> {
  if (!page.length) return
  const listOf = (bind: (value: string) => string) => page.map(({ id }) => bind(id)).join(", ")
  for (const { metric, held, count } of COUNTERS.filter(({ metric }) => metrics.includes(metric))) {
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
}

/** `recountUsage` of what the database of one site, `db`, holds: its entries and its media. */
export async function recountSite(options: Omit<RecountOptions, "listed">, tenant: string): Promise<void> {
  const site = await sharedOf(options.db).first<{ plan: string }>`SELECT plan FROM cms_tenants WHERE id = ${tenant}`
  if (site) await recount(options, [{ id: tenant, plan: site.plan }], ["entries", "media_bytes"])
}

/**
 * Sets each counter of rows that is not what the rows are to what they are, as after writes of a version that did not count. The counters
 * of a page of sites are compared in one read, and one that differs is counted again alone, under its lock; a count that so reaches 80 or
 * 100 % of its limit is told like any other. Then drops the counts of requests older than `KEPT_DAYS`. A page or a site that fails is
 * logged and left to the next run.
 */
export async function recountUsage(options: RecountOptions): Promise<void> {
  const { db, listed, log, now = new Date(), signal } = options
  const kept = requestsOn(dayOf(now.getTime() - KEPT_DAYS * DAY))
  for await (const page of pagesOf(db, listed)) {
    if (signal?.aborted) return
    try {
      await recount(options, page, ["users"])
      await recount(
        options,
        page.filter(({ isOwn }) => !isOwn),
        ["entries", "media_bytes"],
      )
      if (signal?.aborted) return
      await db.run`${statement(
        (bind) =>
          `DELETE FROM cms_usage WHERE tenant_id IN (${page.map(({ id }) => bind(id)).join(", ")}) AND metric LIKE 'requests:%' AND metric < ${bind(kept)}`,
      )}`
    } catch (error) {
      log.error(
        error,
        `cms: the usage of the sites from ${JSON.stringify(page[0]!.id)} to ${JSON.stringify(page.at(-1)!.id)} could not be counted; the next cms:purge counts it`,
      )
    }
  }
}
