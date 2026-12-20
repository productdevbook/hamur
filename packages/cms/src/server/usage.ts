import type { Database } from "@hamur/db"
import { createError, emitAppEvent, useLogger, type SqlFragment } from "hamur/server"
import { BASE_TENANT } from "hamur/server/internal"
import type { CmsUsageEvent } from "../events.ts"
import type { CmsPlan } from "../types.ts"
import { unlocked } from "./admin/domains.ts"
import { statement, type Bind } from "./publish.ts"
import { sharedOf } from "./shared.ts"

/** What each plan of `cms.plans` limits, by its name. */
export type PlanLimits = Readonly<
  Record<string, Pick<CmsPlan, "entries" | "mediaBytes" | "users" | "requests" | "locales">>
>

/** The key of a plan that limits each metric, in the order the admin shows them. */
const LIMITED_BY = { entries: "entries", media_bytes: "mediaBytes", users: "users", requests: "requests" } as const

export type UsageMetric = keyof typeof LIMITED_BY

/** What a plan limits: the metrics, and the locales a site has entries in, which nothing counts beforehand. */
const LIMITS = { ...LIMITED_BY, locales: "locales" } as const

type Limited = keyof typeof LIMITS

/** The metrics `cms_usage` keeps in one row a site; `requests` has a row a day. */
export type Counter = Exclude<UsageMetric, "requests">

/** How much of a metric a site uses, and the limit of its plan when it has one. */
export interface ShownUsage {
  value: number
  limit?: number
}

/** The UTC day of a time, as `2026-12-18`. */
export const dayOf = (time: number): string => new Date(time).toISOString().slice(0, 10)

/** The metric of `cms_usage` that counts the requests of one day. */
export const requestsOn = (day: string): string => `requests:${day}`

/** A site and the plan its row names. */
interface Planned {
  id: string
  plan: string
}

const WARNED_MAX = 1_000
/** The sites this instance logged as on a plan `cms.plans` does not have, so one asked for again is not logged again. */
const warned = new Set<string>()

/** The plan whose limits hold a site: its own, or the first of `cms.plans`, which a new site gets, for one the config no longer names. */
function heldTo(limits: PlanLimits, { id, plan }: Planned): string | undefined {
  if (Object.hasOwn(limits, plan)) return plan
  const [first] = Object.keys(limits)
  const key = JSON.stringify([id, plan])
  if (first === undefined || warned.has(key)) return first
  if (warned.size >= WARNED_MAX) warned.delete(warned.values().next().value!)
  warned.add(key)
  useLogger()
    .child({ name: "cms" })
    .warn(
      `cms: site ${JSON.stringify(id)} has the plan ${JSON.stringify(plan)}, which cms.plans does not have; it is held to the limits of ${JSON.stringify(first)}`,
    )
  return first
}

/** The limit the plan of `site` sets on a metric, `undefined` for none. The base site is the operator's own, whom no plan holds. */
export function limitIn(limits: PlanLimits, site: Planned, metric: Limited): number | undefined {
  if (site.id === BASE_TENANT) return undefined
  const plan = heldTo(limits, site)
  return plan === undefined ? undefined : limits[plan]![LIMITS[metric]]
}

/** Whether any plan limits the metric. */
export const isLimited = (limits: PlanLimits, metric: Limited): boolean =>
  Object.values(limits).some((plan) => plan[LIMITS[metric]] !== undefined)

/** The limit the plan of `tenant` sets on a metric; the database is asked only when some plan limits it. */
export async function limitOf(
  db: Database,
  tenant: string,
  limits: PlanLimits | undefined,
  metric: Limited,
): Promise<number | undefined> {
  if (!limits || !isLimited(limits, metric)) return undefined
  const row = await sharedOf(db).first<{ plan: string }>`SELECT plan FROM cms_tenants WHERE id = ${tenant}`
  return row && limitIn(limits, { id: tenant, plan: row.plan }, metric)
}

/** The 403 of a write that would pass the limit of the site's plan. */
export const overPlan = (limit: number, metric: "entries" | "users" | "locales") =>
  createError({
    status: 403,
    message: `This site's plan allows ${limit} ${metric}. Delete some or change the plan.`,
  })

/** The site's counter row, locked until the batch ends, so every write that changes the count of one site runs after the other. */
export const lockCounter = (tenant: string, metric: Counter): SqlFragment =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_usage (tenant_id, metric, value) VALUES (${bind(tenant)}, '${metric}', 0) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE value = cms_usage.value" : "ON CONFLICT (tenant_id, metric) DO UPDATE SET value = cms_usage.value"}`,
  )

const counterAt = (bind: Bind, tenant: string, metric: Counter) =>
  `FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric = '${metric}'`

/** The condition of a statement that adds one to what a limit counts, in a batch that holds the counter. */
export const hasRoom = (bind: Bind, tenant: string, metric: Counter, limit: number): string =>
  `(SELECT value ${counterAt(bind, tenant, metric)}) < ${limit}`

/** The entries of a site its plan counts: those neither in the trash nor hidden. */
export const COUNTED = "trashed_at IS NULL AND hidden = 0"

/** The statement that counts the entries of a site from their rows. */
export const countEntries = (tenant: string): SqlFragment =>
  statement(
    (bind) =>
      `UPDATE cms_usage SET value = (SELECT COUNT(*) FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND ${COUNTED}) WHERE tenant_id = ${bind(tenant)} AND metric = 'entries'`,
  )

type RunResult = Awaited<ReturnType<Database["run"]>>

/** What a batch does to one counter of a site. */
interface Count {
  tenant: string
  metric: Counter
  /** The limit of the site's plan, whose crossing is told. */
  limit?: number | undefined
  /** The statement that moves the counter by what the steps did. */
  count: SqlFragment
}

/**
 * Runs `steps` between the lock of a counter and its `count` as one `db.batch`, so the counter always says what the rows do. With a
 * limit, `isFull` is whether there was no room left before the steps, and a count that crossed 80 or 100 % is told once it is committed.
 */
export async function countedBatch(
  db: Database,
  { tenant, metric, limit, count }: Count,
  steps: readonly SqlFragment[],
): Promise<{ results: RunResult[]; isFull: boolean }> {
  const run = (fragment: SqlFragment) => db.run`${fragment}`
  const lock = run(lockCounter(tenant, metric))
  if (limit === undefined) {
    const results = await unlocked(() => db.batch([lock, ...steps.map(run), run(count)]))
    return { results: results.slice(1, -1), isFull: false }
  }
  type Stored = { value: number | string }
  const read = () =>
    db.first<Stored>`${statement((bind, dialect) => `SELECT value ${counterAt(bind, tenant, metric)}${dialect === "sqlite" ? "" : " FOR UPDATE"}`)}`
  const all: ReadonlyArray<RunResult | Stored | undefined> = await unlocked(() =>
    db.batch([lock, read(), ...steps.map(run), run(count), read()]),
  )
  const before = Number((all[1] as Stored).value)
  const value = Number((all.at(-1) as Stored).value)
  await tellUsage({ tenant, metric, value, limit }, before)
  return { results: all.slice(2, -2) as RunResult[], isFull: before >= limit }
}

/** The highest of 80 and 100 % of `limit` that `value` reached, 0 for neither or without a limit. */
const markOf = (value: number, limit: number | undefined) =>
  limit === undefined ? 0 : ([100, 80].find((percent) => value * 100 >= limit * percent) ?? 0)

/** Emits `cms.usage` when a count that was `before` reached 80 or 100 % of its limit, once for one that passed both. */
export async function tellUsage(usage: CmsUsageEvent, before: number): Promise<void> {
  if (markOf(usage.value, usage.limit) > markOf(before, usage.limit)) await emitUsage(usage)
}

/**
 * Emits `cms.usage` for each metric whose use is at a higher mark of the plan a site has now than it was of the one before, and answers
 * what the site uses, or nothing when that could not be read.
 */
export async function tellPlan(
  db: Database,
  { id, plan }: Planned,
  before: string,
  limits: PlanLimits,
): Promise<Record<string, ShownUsage> | undefined> {
  try {
    const used = (await shownUsage(db, [{ id, plan }], limits)).get(id)!
    for (const [metric, { value, limit }] of Object.entries(used)) {
      const was = limitIn(limits, { id, plan: before }, metric as UsageMetric)
      if (limit !== undefined && markOf(value, limit) > markOf(value, was))
        await emitUsage({ tenant: id, metric, value, limit })
    }
    return used
  } catch (error) {
    return untold(id, error)
  }
}

/** Logs that the usage of a site whose plan changed could not be read; the change stands. */
export function untold(id: string, error: unknown): undefined {
  useLogger()
    .child({ name: "cms" })
    .error(error, `cms: the usage of site ${id} could not be read after its plan changed; cms.usage is not told`)
}

async function emitUsage(usage: CmsUsageEvent): Promise<void> {
  const { tenant, metric } = usage
  try {
    await emitAppEvent("cms.usage", usage)
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: a listener of cms.usage failed for ${metric} of site ${tenant}; it is not told again`)
  }
}

/** What each of `sites` uses, by id and metric: the metrics counted so far and those its plan limits. `requests` are those of today. */
export async function shownUsage(
  db: Database,
  sites: ReadonlyArray<{ id: string; plan: string | undefined }>,
  limits: PlanLimits = {},
): Promise<Map<string, Record<string, ShownUsage>>> {
  if (!sites.length) return new Map()
  const today = requestsOn(dayOf(Date.now()))
  const read = (from: Database) =>
    from.sql<{ tenant_id: string; metric: string; value: number | string }>`${statement(
      (bind) =>
        `SELECT tenant_id, metric, value FROM cms_usage WHERE tenant_id IN (${sites.map(({ id }) => bind(id)).join(", ")}) AND metric IN ('entries', 'media_bytes', 'users', ${bind(today)})`,
    )}`
  const rows = await Promise.all([...new Set([sharedOf(db), db])].map((from) => read(from)))
  const counted = new Map(rows.flat().map(({ tenant_id, metric, value }) => [`${metric} ${tenant_id}`, Number(value)]))
  return new Map(
    sites.map(({ id, plan }) => {
      const metrics = (Object.keys(LIMITED_BY) as UsageMetric[]).flatMap((metric): Array<[string, ShownUsage]> => {
        const value = counted.get(`${metric === "requests" ? today : metric} ${id}`)
        const limit = plan === undefined ? undefined : limitIn(limits, { id, plan }, metric)
        if (value === undefined && limit === undefined) return []
        return [[metric, { value: value ?? 0, ...(limit === undefined ? {} : { limit }) }]]
      })
      return [id, Object.fromEntries(metrics)]
    }),
  )
}
