import type { Database } from "@hamur/db"
import { useLogger, useSiteConfig, type HamurEvent } from "hamur/server"
import { BASE_TENANT, isPrerender, listedTenantId } from "hamur/server/internal"
import { MEDIA_ROUTE } from "./media-url.ts"
import { statement } from "./publish.ts"
import { below, inAdmin, plain } from "./request.ts"
import { dayOf, limitIn, requestsOn, tellUsage, type PlanLimits } from "./usage.ts"

export const NO_REQUESTS_LEFT = "This site has used its requests for today."

/** How often an instance writes what it counted. */
const EVERY = 60_000
const DAY = 86_400_000
/** The sites of one batch: D1 binds at most 100 values in a statement. */
const BATCH = 40

export interface RequestCounterOptions {
  database: () => Database
  limits: PlanLimits
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, whose requests count for nothing, so a site past its limit can still be edited. */
  adminPath: string
}

/** What this instance knows of one site's requests on one day. */
interface Count {
  tenant: string
  day: string
  limit: number | undefined
  /** What `cms_usage` held when it was last read, every instance's writes among it. */
  stored: number
  /** Counted here and in a write that has not ended. */
  sending: number
  /** Counted here and in no write yet. */
  pending: number
  /** The site was asked for since the last write. */
  asked: boolean
  /** When the next write is due. */
  due: number
  ready: Promise<void>
}

/**
 * Counts the requests of the sites made at run time and answers 429 once a site has used those of its plan for the UTC day. The count is
 * kept in memory and added to `cms_usage` after an answer, at most once a minute for each site, so no request waits for a write. The
 * first request of a site reads its plan and its count; each write reads them again, with what the other instances counted.
 */
export function createRequestCounter({ database, limits, baseURL, adminPath }: RequestCounterOptions) {
  const counts = new Map<string, Count>()

  const read = async (db: Database, count: Count): Promise<void> => {
    try {
      const row = await db.first<{
        plan: string
        value: number | string | null
      }>`SELECT t.plan, u.value FROM cms_tenants t LEFT JOIN cms_usage u ON u.tenant_id = t.id AND u.metric = ${requestsOn(count.day)} WHERE t.id = ${count.tenant}`
      if (!row) return
      count.limit = limitIn(limits, row.plan, "requests")
      count.stored = Number(row.value ?? 0)
    } catch (error) {
      useLogger()
        .child({ name: "cms" })
        .error(error, `cms: the requests of site ${count.tenant} could not be read; the next write reads them`)
    }
  }

  /** Adds what was counted of `due`, all of one day, to `cms_usage` as one batch, and reads the plans and the counts as they are then. */
  const send = async (db: Database, day: string, due: Count[]): Promise<void> => {
    const metric = requestsOn(day)
    const adds = due
      .filter(({ sending }) => sending > 0)
      .map(({ tenant, sending }) =>
        statement(
          (bind, dialect) =>
            `INSERT INTO cms_usage (tenant_id, metric, value) SELECT id, ${dialect === "postgres" ? `CAST(${bind(metric)} AS text)` : bind(metric)}, ${sending} FROM cms_tenants WHERE id = ${bind(tenant)} ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE value = cms_usage.value + VALUES(value)" : "ON CONFLICT (tenant_id, metric) DO UPDATE SET value = cms_usage.value + excluded.value"}`,
        ),
      )
    type Stored = { id: string; plan: string; value: number | string | null }
    const stored = statement(
      (bind) =>
        `SELECT t.id, t.plan, u.value FROM cms_tenants t LEFT JOIN cms_usage u ON u.tenant_id = t.id AND u.metric = ${bind(metric)} WHERE t.id IN (${due.map(({ tenant }) => bind(tenant)).join(", ")})`,
    )
    let rows: Stored[]
    try {
      const results = await db.batch([...adds.map((add) => db.run`${add}`), db.sql<Stored>`${stored}`])
      rows = results.at(-1) as Stored[]
    } catch (error) {
      for (const count of due) {
        count.pending += count.sending
        count.sending = 0
      }
      useLogger()
        .child({ name: "cms" })
        .error(error, `cms: the requests of ${due.length} sites could not be counted; the next write adds them`)
      return
    }
    const found = new Map(rows.map((row) => [row.id, row]))
    for (const count of due) {
      const row = found.get(count.tenant)
      const { sending } = count
      count.sending = 0
      if (!row) continue
      count.limit = limitIn(limits, row.plan, "requests")
      count.stored = Number(row.value ?? 0)
      const { tenant, limit, stored: value } = count
      if (limit !== undefined) await tellUsage({ tenant, metric: "requests", value, limit }, value - sending)
    }
  }

  /** Writes every count that is due, and forgets the sites nobody asked for since their last one. */
  const flush = async (now: number): Promise<void> => {
    const due: Count[] = []
    for (const [key, count] of counts) {
      if (count.due > now || count.sending > 0) continue
      if (!count.asked && count.pending === 0) {
        counts.delete(key)
        continue
      }
      count.asked = false
      count.sending = count.pending
      count.pending = 0
      count.due = now + EVERY
      due.push(count)
    }
    const db = database()
    // Two instances that write the same sites lock their rows in one order.
    due.sort((a, b) => (a.tenant < b.tenant ? -1 : a.tenant > b.tenant ? 1 : 0))
    for (const day of new Set(due.map((count) => count.day))) {
      const ofDay = due.filter((count) => count.day === day)
      for (let at = 0; at < ofDay.length; at += BATCH) await send(db, day, ofDay.slice(at, at + BATCH))
    }
  }

  return async (event: HamurEvent): Promise<Response | undefined> => {
    const { request, url } = event
    const path = below(url.pathname, baseURL)
    if (isPrerender(request) || path === undefined || inAdmin(path, adminPath)) return undefined
    if (request.method === "PUT" && path.startsWith(MEDIA_ROUTE)) return undefined
    const { tenant } = useSiteConfig(event)
    if (tenant === BASE_TENANT || listedTenantId(tenant)) return undefined
    const now = Date.now()
    const day = dayOf(now)
    const key = `${day} ${tenant}`
    let count = counts.get(key)
    if (!count) {
      count = {
        tenant,
        day,
        limit: undefined,
        stored: 0,
        sending: 0,
        pending: 0,
        asked: true,
        due: now,
        ready: Promise.resolve(),
      }
      counts.set(key, count)
      count.ready = read(database(), count)
    }
    count.asked = true
    await count.ready
    const { limit, stored, sending } = count
    const isUsedUp = limit !== undefined && stored + sending + count.pending >= limit
    if (!isUsedUp) count.pending++
    if (count.due <= now) event.waitUntil(flush(now))
    if (!isUsedUp) return undefined
    const left = Date.parse(day) + DAY - now
    return plain(429, NO_REQUESTS_LEFT, { "retry-after": String(Math.ceil(left / 1000)) })
  }
}
