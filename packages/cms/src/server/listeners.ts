import type { Database } from "@hamur/db"
import { emitAppEvent } from "hamur/server"
import { claimRetry, retryId, type Retry, type RetryKey } from "./retries.ts"
import type { EntryWebhook } from "./webhooks.ts"

export interface EntryKey {
  tenant: string
  collection: string
  id: string
}

/** The `event` that failed and the row that keeps it, as the try claimed it. */
export interface ListenerFailure {
  error: unknown
  event: EntryWebhook
  row: Retry
}

export const listenersId = async ({ tenant, collection, id }: EntryKey): Promise<RetryKey> => ({
  tenant,
  id: await retryId("listeners", collection, id),
})

/** The `body` of the row that keeps the newest event of an entry. */
export const keptBody = (event: EntryWebhook): string =>
  JSON.stringify({ collection: event.collection, id: event.id, event })

export const keptRow = async (db: Database, { tenant, id }: RetryKey): Promise<Retry | undefined> =>
  await db.first<Retry>`SELECT tenant_id, id, what, body, attempts, created_at FROM cms_retries WHERE tenant_id = ${tenant} AND id = ${id}`

/** Deletes the row while it still keeps the event of `body`. */
export async function dropKept(db: Database, { tenant_id, id, body }: Retry): Promise<boolean> {
  const { changes } =
    await db.run`DELETE FROM cms_retries WHERE tenant_id = ${tenant_id} AND id = ${id} AND body = ${body}`
  return changes > 0
}

/** Claims a row for the listeners that nobody has tried: one that was tried is emitted by the run that did, or by its next try. */
const claimUntried = async (db: Database, row: Retry | undefined): Promise<Retry | undefined> =>
  row && Number(row.attempts) === 0 ? claimRetry(db, row) : undefined

/**
 * Emits the event of a `row` the caller made, or the newer one that took the row over since. Nothing when a sweep has tried the row by
 * now, so an announce that was held up emits no event after a later one.
 */
export async function emitFirst(db: Database, row: Retry): Promise<ListenerFailure | undefined> {
  const now = await keptRow(db, { tenant: row.tenant_id, id: row.id })
  const own =
    now?.body === row.body && Number(now.attempts) === Number(row.attempts) ? row : await claimUntried(db, now)
  return own && emitKept(db, own)
}

/**
 * Emits the event of a row the caller claimed, then each newer one that took the row over meanwhile, once its listeners are done, so no
 * listener gets an event while it is at work on the one before. An event that failed and was taken over is dropped.
 */
export async function emitKept(db: Database, claimed: Retry): Promise<ListenerFailure | undefined> {
  for (let row = claimed; ;) {
    const { event } = JSON.parse(row.body) as { event: EntryWebhook }
    // an event kept before it had the field has no previousPaths
    const { type, site: tenant, collection, id, version, path, previousPaths = [] } = event
    let failure: ListenerFailure | undefined
    try {
      const payload = { tenant, collection, id, version, path, previousPaths }
      await emitAppEvent(type as "cms.published" | "cms.unpublished", payload)
    } catch (error) {
      failure = { error, event, row }
    }
    if (!failure && (await dropKept(db, row))) return undefined
    const newer = await keptRow(db, { tenant: row.tenant_id, id: row.id })
    if (newer?.body === row.body) return failure
    const next = await claimUntried(db, newer)
    if (!next) return undefined
    row = next
  }
}

export const listenerFailed = ({ event }: ListenerFailure, wait: string) =>
  `cms: a listener of ${event.type} failed for ${event.collection}/${event.id} of site ${event.site}; cms:due emits it again in ${wait}`
