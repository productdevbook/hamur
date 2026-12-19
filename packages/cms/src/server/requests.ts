import type { Database } from "@hamur/db"
import { useLogger, useSiteConfig, type HamurEvent } from "hamur/server"
import { BASE_TENANT, callerOf, isPrerender, listedTenantId } from "hamur/server/internal"
import { MEDIA_ROUTE } from "./media-url.ts"
import { statement } from "./publish.ts"
import { below, inAdmin, plain, servesPath, signInPaths } from "./request.ts"
import { dayOf, limitIn, requestsOn, tellUsage, type PlanLimits } from "./usage.ts"

export const NO_REQUESTS_LEFT = "This site has used its requests for today."

/** How often an instance writes what it counted of a site, and how long such a write may take. */
const EVERY = 60_000
const DAY = 86_400_000
/** The sites one request writes; the next one writes those left. */
const WRITES = 20

export interface RequestCounterOptions {
  database: () => Database
  limits: PlanLimits
  /** `app.baseURL`. */
  baseURL: string
  /** The admin's path below `app.baseURL`, whose requests count for nothing, so a site past its limit can still be edited. */
  adminPath: string
  /** `auth.redirect.login`: it and the paths below it are never refused. */
  login: string
}

/** What this instance knows of one site's requests on one day. */
interface Count {
  tenant: string
  day: string
  /** Whether `limit` and `stored` were read; no request waits for a second read after one that failed. */
  read: "none" | "failed" | "done"
  limit: number | undefined
  /** What `cms_usage` held when it was last read, every instance's writes among it. */
  stored: number
  /** Counted here and in no write yet. */
  pending: number
  /** The part of `pending` whose write had no answer, so `cms_usage` may hold it already. */
  unsure: number
  /** The write that has not ended, and what it adds. */
  write: { adds: number } | undefined
  /** The site was asked for since the last write. */
  asked: boolean
  /** When the next write is due. */
  due: number
}

/**
 * Counts the requests of the sites made at run time and answers 429 once a site has used those of its plan for the UTC day. The count is
 * kept in memory and added to `cms_usage` after an answer, at most once a minute for each site, so no request waits for a write. The
 * first request of a site reads its plan and its count; each write reads them again, with what the other instances counted, and so does a
 * request that would be refused by what was read over a minute ago.
 *
 * Only values are kept between requests, never a promise: on Workers the work of a request that ended never settles.
 */
export function createRequestCounter({ database, limits, baseURL, adminPath, login }: RequestCounterOptions) {
  const counts = new Map<string, Count>()
  const signIn = signInPaths(login)

  const read = async (count: Count, now: number): Promise<void> => {
    const { tenant, day } = count
    const isFirst = count.read !== "done"
    let row: { plan: string; value: number | string | null } | undefined
    try {
      row = await database().first<{
        plan: string
        value: number | string | null
      }>`SELECT t.plan, u.value FROM cms_tenants t LEFT JOIN cms_usage u ON u.tenant_id = t.id AND u.metric = ${requestsOn(day)} WHERE t.id = ${tenant}`
    } catch (error) {
      useLogger()
        .child({ name: "cms" })
        .error(error, `cms: the requests of site ${tenant} could not be read; the next write reads them`)
      if (count.read === "none") count.read = "failed"
      return
    }
    if (isFirst && count.read === "done") return
    count.read = "done"
    if (!row) return
    count.limit = limitIn(limits, { id: tenant, plan: row.plan }, "requests")
    if (isFirst || count.due <= now) count.stored = Number(row.value ?? 0)
  }

  /** Adds what was counted of a site to `cms_usage`, and reads its plan and its count as they are then. */
  const send = async (db: Database, count: Count, write: { adds: number }): Promise<void> => {
    const { tenant, day } = count
    const { adds } = write
    const metric = requestsOn(day)
    const add = statement(
      (bind, dialect) =>
        `INSERT INTO cms_usage (tenant_id, metric, value) SELECT id, ${dialect === "postgres" ? `CAST(${bind(metric)} AS text)` : bind(metric)}, ${adds} FROM cms_tenants WHERE id = ${bind(tenant)} ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE value = cms_usage.value + VALUES(value)" : "ON CONFLICT (tenant_id, metric) DO UPDATE SET value = cms_usage.value + excluded.value"}`,
    )
    type Stored = { plan: string; value: number | string | null }
    let row: Stored | undefined
    try {
      const results = await db.batch([
        ...(adds > 0 ? [db.run`${add}`] : []),
        db.first<Stored>`SELECT t.plan, u.value FROM cms_tenants t LEFT JOIN cms_usage u ON u.tenant_id = t.id AND u.metric = ${metric} WHERE t.id = ${tenant}`,
      ])
      row = results.at(-1) as Stored | undefined
    } catch (error) {
      if (count.write === write) {
        count.write = undefined
        count.pending += adds
        count.unsure += adds
      }
      useLogger()
        .child({ name: "cms" })
        .error(error, `cms: the requests of site ${tenant} could not be counted; the next write adds them`)
      return
    }
    if (count.write !== write) return
    const added = adds + count.unsure
    Object.assign(count, { write: undefined, unsure: 0 })
    if (!row) return
    const value = Number(row.value ?? 0)
    const limit = limitIn(limits, { id: tenant, plan: row.plan }, "requests")
    Object.assign(count, { read: "done", limit, stored: value })
    if (limit !== undefined) await tellUsage({ tenant, metric: "requests", value, limit }, value - added)
  }

  /**
   * Writes the counts that are due, each apart from the others and from what their listeners do, and forgets the sites nobody asked for
   * since their last one. A write that has not ended when the next is due is given up and its count added again.
   */
  const flush = async (now: number): Promise<void> => {
    const writes: Array<() => Promise<void>> = []
    const db = database()
    for (const [key, count] of counts) {
      if (count.due > now) continue
      if (writes.length === WRITES) break
      const unanswered = count.write?.adds ?? 0
      count.pending += unanswered
      count.unsure += unanswered
      count.write = undefined
      if (!count.asked && count.pending === 0) {
        counts.delete(key)
        continue
      }
      const write = { adds: count.pending }
      Object.assign(count, { write, pending: 0, asked: false, due: now + EVERY })
      writes.push(() => send(db, count, write))
    }
    await Promise.all(writes.map((write) => write()))
  }

  return async (event: HamurEvent): Promise<Response | undefined> => {
    const { request, url } = event
    const path = below(url.pathname, baseURL)
    if (callerOf(request) || isPrerender(request) || path === undefined || inAdmin(path, adminPath)) return undefined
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
        read: "none",
        limit: undefined,
        stored: 0,
        pending: 0,
        unsure: 0,
        write: undefined,
        asked: true,
        due: now,
      }
      counts.set(key, count)
    }
    count.asked = true
    if (count.read === "none") await read(count, now)
    const isUsedUp = () =>
      count.limit !== undefined && count.stored + (count.write?.adds ?? 0) + count.pending >= count.limit
    const isSignIn = servesPath(path, signIn)
    if (!isSignIn && count.due <= now && isUsedUp()) await read(count, now)
    const isRefused = !isSignIn && isUsedUp()
    if (!isRefused) count.pending++
    if (count.due <= now) event.waitUntil(flush(now))
    if (!isRefused) return undefined
    const left = Date.parse(day) + DAY - now
    return plain(429, NO_REQUESTS_LEFT, { "retry-after": String(Math.ceil(left / 1000)) })
  }
}
