import type { Database } from "@hamur/db"
import { bindAs, statement, type Bind } from "./publish.ts"

const MINUTE = 60_000
const WAIT_MAX = 60

/** How long what left the app and failed is tried again, in ms from its first failure. */
export const RETRY_FOR = 24 * 60 * MINUTE

/** The wait after `failures` failed tries, 1, 2, 4 and so on up to 60 minutes, in ms and as a log line says it. */
export function retryWait(failures: number): { ms: number; text: string } {
  const minutes = Math.min(2 ** (failures - 1), WAIT_MAX)
  return { ms: minutes * MINUTE, text: minutes === 1 ? "1 minute" : `${minutes} minutes` }
}

/**
 * The `what` of a row that keeps an entry: its events not emitted yet, or its failed announce; or a collection whose change of readers is
 * not announced yet. That of a webhook is its id.
 */
export type EntryRetry = "listeners" | "announce" | "collection"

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

const OF_ENTRIES = "('listeners', 'announce', 'collection')"
/** The most rows of one site a sweep takes: the first of every site, then the second of every site, and so on. */
const PER_SITE = 20
const PER_SWEEP = 500

/** The `id` of a row: the SHA-256 of what names it, so the same failure is kept once. */
export async function retryId(...name: string[]): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(name.join("\n")))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** The statement that keeps a row as one that failed once, while `guard` holds; one that is there already stays as it is. */
export const insertRetry = ({ tenant, id }: RetryKey, what: string, body: string, guard = (_bind: Bind) => "1 = 1") =>
  statement((bind, dialect) => {
    const now = new Date()
    const text = (value: string) => bindAs(bind, dialect, value, "text")
    const time = (value: Date) => bindAs(bind, dialect, value, "timestamptz")
    const next = new Date(now.getTime() + retryWait(1).ms)
    const values = [text(tenant), text(id), text(what), text(body), "1", time(next), time(now)].join(", ")
    // IGNORE and not ON DUPLICATE KEY: a client with CLIENT_FOUND_ROWS counts the row an update leaves as it is.
    const [into, from, conflict] =
      dialect === "mysql"
        ? ["INSERT IGNORE INTO", " FROM DUAL", ""]
        : ["INSERT INTO", "", " ON CONFLICT (tenant_id, id) DO NOTHING"]
    return `${into} cms_retries (tenant_id, id, what, body, attempts, next_at, created_at) SELECT ${values}${from} WHERE ${guard(bind)}${conflict}`
  })

export async function keepRetry(db: Database, key: RetryKey, what: string, body: string): Promise<void> {
  await db.run`${insertRetry(key, what, body)}`
}

/** The rows of webhooks, or of entries and collections, whose wait is over, the sites in turns. */
export function dueRetries(db: Database, of: "webhooks" | "entries"): Promise<Retry[]> {
  const due = statement(
    (bind) =>
      `SELECT tenant_id, id, what, body, attempts, created_at FROM (SELECT tenant_id, id, what, body, attempts, next_at, created_at, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY next_at, id) AS place FROM cms_retries WHERE next_at <= ${bind(new Date())} AND what ${of === "entries" ? "IN" : "NOT IN"} ${OF_ENTRIES}) due WHERE place <= ${PER_SITE} ORDER BY place, next_at, tenant_id LIMIT ${PER_SWEEP}`,
  )
  return Promise.resolve(db.sql<Retry>`${due}`)
}

/**
 * Claims a row for a try: counts it as failed until it succeeds and puts the next one off. Resolves the row as it is then, or nothing
 * when it is no longer as it was read, since another run took it.
 */
export async function claimRetry(db: Database, row: Retry): Promise<Retry | undefined> {
  const { tenant_id, id, body } = row
  const before = Number(row.attempts)
  const attempts = before + 1
  const next = new Date(Date.now() + retryWait(attempts).ms)
  const { changes } =
    await db.run`UPDATE cms_retries SET attempts = ${attempts}, next_at = ${next} WHERE tenant_id = ${tenant_id} AND id = ${id} AND attempts = ${before} AND body = ${body}`
  return changes ? { ...row, attempts } : undefined
}

/** The wait before the next try of a claimed row, as a log line says it. */
export const waitOf = ({ attempts }: Retry): string => retryWait(Number(attempts)).text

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
  }>`SELECT DISTINCT tenant_id, what FROM cms_retries WHERE created_at <= ${before} AND what NOT IN ('listeners', 'announce', 'collection')`
  for (const { tenant_id: site, what: id } of old) {
    if (Date.now() >= until) return
    const { changes } =
      await db.run`DELETE FROM cms_retries WHERE tenant_id = ${site} AND what = ${id} AND created_at <= ${before}`
    log.error(`cms: gave up on webhook ${id} of site ${site} after 24 hours; events not sent: ${changes}`)
  }
}
