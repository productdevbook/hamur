import type { Database } from "@hamur/db"
import { emitAppEvent } from "hamur/server"
import { retryId, retryWait, type RetryKey } from "./retries.ts"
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

/** The `event` that failed, the first of those left in the row, whose text is `text`. */
export interface ListenerFailure {
  error: unknown
  event: EntryWebhook
  /** How many were emitted before it. */
  emitted: number
  text: string
}

export const listenersId = async ({ tenant, collection, id }: EntryKey): Promise<RetryKey> => ({
  tenant,
  id: await retryId("listeners", collection, id),
})

const textOf = (kept: KeptEvents) => JSON.stringify(kept)
const eventsIn = (text: string) => (JSON.parse(text) as KeptEvents).events

export async function keptText(db: Database, { tenant, id }: RetryKey): Promise<string | undefined> {
  const row = await db.first<{ body: string }>`SELECT body FROM cms_retries WHERE tenant_id = ${tenant} AND id = ${id}`
  return row?.body
}

/**
 * The text of the row of an entry that `kept` is the text of now, with `events` at its end, but for those it holds: whoever emits the row
 * takes them too, so the listeners get an entry's events in order.
 */
export function withEvents({ collection, id }: EntryKey, kept: string | undefined, events: EntryWebhook[]): string {
  const before = kept === undefined ? [] : eventsIn(kept)
  const there = new Set(before.map((event) => JSON.stringify(event)))
  const added = events.filter((event) => !there.has(JSON.stringify(event)))
  return kept !== undefined && !added.length ? kept : textOf({ collection, id, events: [...before, ...added] })
}

/**
 * Takes the first event out of the row as `kept` had it, emitted or given up, and deletes the row after its last one. The next event
 * starts with no failure and 24 hours of its own. Resolves the text that is left; nothing when another run took the event out, and
 * goes on with the rest.
 */
export async function leave(db: Database, entry: EntryKey, kept: string): Promise<string | undefined> {
  const key = await listenersId(entry)
  const gone = JSON.stringify(eventsIn(kept)[0])
  for (let text: string | undefined = kept; text !== undefined; text = await keptText(db, key)) {
    const [first, ...events] = eventsIn(text)
    if (JSON.stringify(first) !== gone) return undefined
    if (!events.length) {
      const { changes } =
        await db.run`DELETE FROM cms_retries WHERE tenant_id = ${key.tenant} AND id = ${key.id} AND body = ${text}`
      if (changes) return undefined
      continue
    }
    const next = textOf({ collection: entry.collection, id: entry.id, events })
    const now = new Date()
    const { changes } =
      await db.run`UPDATE cms_retries SET body = ${next}, attempts = 1, next_at = ${new Date(now.getTime() + retryWait(1).ms)}, created_at = ${now} WHERE tenant_id = ${key.tenant} AND id = ${key.id} AND body = ${text}`
    if (changes) return next
  }
  return undefined
}

/** Emits the events of a row in order, those another announce adds meanwhile too, until one fails. */
export async function emitKept(db: Database, entry: EntryKey, kept: string): Promise<ListenerFailure | undefined> {
  let emitted = 0
  for (let text: string | undefined = kept; text !== undefined;) {
    const [event] = eventsIn(text)
    if (!event) return undefined
    const { type, site: tenant, collection, id, version, path } = event
    try {
      await emitAppEvent(type as "cms.published" | "cms.unpublished", { tenant, collection, id, version, path })
    } catch (error) {
      return { error, emitted, event, text }
    }
    emitted++
    text = await leave(db, entry, text)
  }
  return undefined
}

export const listenerFailed = ({ event }: ListenerFailure, wait: string) =>
  `cms: a listener of ${event.type} failed for ${event.collection}/${event.id} of site ${event.site}; cms:due emits it again in ${wait}`
