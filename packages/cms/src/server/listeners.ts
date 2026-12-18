import type { Database } from "@hamur/db"
import { emitAppEvent } from "hamur/server"
import { keepRetry, retryId, type RetryKey } from "./retries.ts"
import type { EntryWebhook } from "./webhooks.ts"

export interface EntryKey {
  tenant: string
  collection: string
  id: string
}

/** The `body` of a row that keeps the events of an entry, oldest first. */
interface KeptEvents {
  collection: string
  id: string
  events: EntryWebhook[]
}

/** Events that were not all emitted: `events` are left in the row, whose text is `text`. */
export interface ListenerFailure {
  error: unknown
  /** How many were emitted before the one that failed, the first of `events`. */
  emitted: number
  events: EntryWebhook[]
  text: string
}

export const listenersId = async ({ tenant, collection, id }: EntryKey): Promise<RetryKey> => ({
  tenant,
  id: await retryId("listeners", collection, id),
})

const textOf = (kept: KeptEvents) => JSON.stringify(kept)
const eventsIn = (text: string) => (JSON.parse(text) as KeptEvents).events

async function keptText(db: Database, { tenant, id }: RetryKey): Promise<string | undefined> {
  const row = await db.first<{ body: string }>`SELECT body FROM cms_retries WHERE tenant_id = ${tenant} AND id = ${id}`
  return row?.body
}

/**
 * Keeps the events of an entry until they are emitted. Resolves the text of the row for the caller to `emitKept`, or nothing when the
 * row was there: the events are then at its end, for whoever emits that row, so the listeners get an entry's events in order.
 */
export async function keepEvents(
  db: Database,
  { tenant, collection, id }: EntryKey,
  events: EntryWebhook[],
): Promise<string | undefined> {
  const key = await listenersId({ tenant, collection, id })
  const text = textOf({ collection, id, events })
  for (;;) {
    if (await keepRetry(db, key, "listeners", text)) return text
    const kept = await keptText(db, key)
    if (kept === undefined) continue
    const before = eventsIn(kept)
    const there = new Set(before.map((event) => JSON.stringify(event)))
    const added = events.filter((event) => !there.has(JSON.stringify(event)))
    if (!added.length) return undefined
    const next = textOf({ collection, id, events: [...before, ...added] })
    const { changes } =
      await db.run`UPDATE cms_retries SET body = ${next} WHERE tenant_id = ${key.tenant} AND id = ${key.id} AND body = ${kept}`
    if (changes) return undefined
  }
}

/** Takes `event` out of the row and deletes the row after its last one; resolves the text that is left. */
async function leave(
  db: Database,
  key: RetryKey,
  entry: EntryKey,
  kept: string,
  event: EntryWebhook,
): Promise<string | undefined> {
  const gone = JSON.stringify(event)
  for (let text: string | undefined = kept; text !== undefined; text = await keptText(db, key)) {
    const before = eventsIn(text)
    const events = before.filter((other) => JSON.stringify(other) !== gone)
    if (events.length === before.length) return text
    if (!events.length) {
      const { changes } =
        await db.run`DELETE FROM cms_retries WHERE tenant_id = ${key.tenant} AND id = ${key.id} AND body = ${text}`
      if (changes) return undefined
      continue
    }
    const next = textOf({ collection: entry.collection, id: entry.id, events })
    const { changes } =
      await db.run`UPDATE cms_retries SET body = ${next} WHERE tenant_id = ${key.tenant} AND id = ${key.id} AND body = ${text}`
    if (changes) return next
  }
  return undefined
}

/** Emits the events of a row in order, those another announce adds meanwhile too, until one fails. */
export async function emitKept(db: Database, entry: EntryKey, kept: string): Promise<ListenerFailure | undefined> {
  const key = await listenersId(entry)
  let emitted = 0
  for (let text: string | undefined = kept; text !== undefined;) {
    const events = eventsIn(text)
    const [event] = events
    if (!event) return undefined
    const { type, site: tenant, collection, id, version, path } = event
    try {
      await emitAppEvent(type as "cms.published" | "cms.unpublished", { tenant, collection, id, version, path })
    } catch (error) {
      return { error, emitted, events, text }
    }
    emitted++
    text = await leave(db, key, entry, text, event)
  }
  return undefined
}

export const listenerFailed = ({ events: [event] }: ListenerFailure, wait: string) =>
  `cms: a listener of ${event!.type} failed for ${event!.collection}/${event!.id} of site ${event!.site}; cms:due emits it again in ${wait}`
