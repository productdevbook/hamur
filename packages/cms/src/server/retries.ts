import type { Database } from "@hamur/db"
import { statement } from "./publish.ts"

const MINUTE = 60_000
const WAIT_MAX = 60

/** How long what left the app and failed is tried again, in ms from its first failure. */
export const RETRY_FOR = 24 * 60 * MINUTE

/** The wait after `failures` failed tries, 1, 2, 4 and so on up to 60 minutes, in ms and as a log line says it. */
export function retryWait(failures: number): { ms: number; text: string } {
  const minutes = Math.min(2 ** (failures - 1), WAIT_MAX)
  return { ms: minutes * MINUTE, text: minutes === 1 ? "1 minute" : `${minutes} minutes` }
}

/** The `what` of a row that keeps an entry: its events not emitted yet, or its failed announce. That of a webhook is its id. */
export type EntryRetry = "listeners" | "announce"

/** A row of `cms_retries`. */
export interface Retry {
  tenant_id: string
  id: string
  what: string
  body: string
  attempts: number | string
  created_at: unknown
}

/** A kept row: its site and its `id`. */
export interface RetryKey {
  tenant: string
  id: string
}

const OF_ENTRIES = "('listeners', 'announce')"
/** The most rows of one site a sweep takes: the first of every site, then the second of every site, and so on. */
const PER_SITE = 20
const PER_SWEEP = 500

/** The `id` of a row: the SHA-256 of what names it, so the same failure is kept once. */
export async function retryId(...name: string[]): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(name.join("\n")))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Keeps a row as one that failed once; `false` where it is there already, which stays as it is. */
export async function keepRetry(db: Database, { tenant, id }: RetryKey, what: string, body: string): Promise<boolean> {
  const insert = statement((bind, dialect) => {
    const now = new Date()
    const values = [tenant, id, what, body, 1, new Date(now.getTime() + retryWait(1).ms), now].map(bind).join(", ")
    // IGNORE and not ON DUPLICATE KEY: a client with CLIENT_FOUND_ROWS counts the row an update leaves as it is.
    const [into, conflict] =
      dialect === "mysql" ? ["INSERT IGNORE INTO", ""] : ["INSERT INTO", " ON CONFLICT (tenant_id, id) DO NOTHING"]
    return `${into} cms_retries (tenant_id, id, what, body, attempts, next_at, created_at) VALUES (${values})${conflict}`
  })
  return (await db.run`${insert}`).changes > 0
}

/** The rows of webhooks or of entries whose wait is over, the sites in turns. */
export function dueRetries(db: Database, of: "webhooks" | "entries"): Promise<Retry[]> {
  const due = statement(
    (bind) =>
      `SELECT tenant_id, id, what, body, attempts, created_at FROM (SELECT tenant_id, id, what, body, attempts, next_at, created_at, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY next_at, id) AS place FROM cms_retries WHERE next_at <= ${bind(new Date())} AND what ${of === "entries" ? "IN" : "NOT IN"} ${OF_ENTRIES}) due WHERE place <= ${PER_SITE} ORDER BY place, next_at, tenant_id LIMIT ${PER_SWEEP}`,
  )
  return Promise.resolve(db.sql<Retry>`${due}`)
}

/** Counts one more failure of a row and puts its next try off by the wait, which it resolves. */
export async function putOff(db: Database, { tenant_id, id, attempts }: Retry): Promise<{ ms: number; text: string }> {
  const failures = Number(attempts) + 1
  const wait = retryWait(failures)
  await db.run`UPDATE cms_retries SET attempts = ${failures}, next_at = ${new Date(Date.now() + wait.ms)} WHERE tenant_id = ${tenant_id} AND id = ${id}`
  return wait
}

/** Starts the waits and the 24 hours of a row over, at its first failure. */
export async function startOver(db: Database, { tenant, id }: RetryKey): Promise<void> {
  const now = new Date()
  const next = new Date(now.getTime() + retryWait(1).ms)
  await db.run`UPDATE cms_retries SET attempts = 1, next_at = ${next}, created_at = ${now} WHERE tenant_id = ${tenant} AND id = ${id}`
}

export async function dropRetry(db: Database, { tenant, id }: RetryKey): Promise<void> {
  await db.run`DELETE FROM cms_retries WHERE tenant_id = ${tenant} AND id = ${id}`
}

/** Drops the webhooks whose first failure is 24 hours old, with one log line per webhook. */
export async function dropOldWebhooks(
  db: Database,
  { until, log }: { until: number; log: { error(message: string): void } },
): Promise<void> {
  if (Date.now() >= until) return
  const before = new Date(Date.now() - RETRY_FOR)
  const old = await db.sql<{
    tenant_id: string
    what: string
  }>`SELECT DISTINCT tenant_id, what FROM cms_retries WHERE created_at <= ${before} AND what NOT IN ('listeners', 'announce')`
  for (const { tenant_id: site, what: id } of old) {
    if (Date.now() >= until) return
    const { changes } =
      await db.run`DELETE FROM cms_retries WHERE tenant_id = ${site} AND what = ${id} AND created_at <= ${before}`
    log.error(`cms: gave up on webhook ${id} of site ${site} after 24 hours; events not sent: ${changes}`)
  }
}
