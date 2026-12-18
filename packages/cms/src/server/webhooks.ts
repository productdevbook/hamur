import type { Database } from "@hamur/db"
import { createError } from "hamur/server"
import { sealFor, unsealFor, urlProblem } from "hamur/server/internal"
import { statement } from "./publish.ts"
import { RETRY_FOR, retryWait } from "./retries.ts"
import { settingsOf } from "./tenants.ts"

const EVENTS = ["published", "unpublished", "deleted"] as const

export type WebhookEvent = (typeof EVENTS)[number]

/** A webhook as `settings.webhooks` of a site keeps it. */
export interface Webhook {
  id: string
  url: string
  /** Its Standard Webhooks secret, `whsec_…`, sealed with `HAMUR_KEY`. */
  secret: string
  events: WebhookEvent[]
}

/** A webhook as the admin reads it. */
export type ShownWebhook = Omit<Webhook, "secret">

/** The JSON body of a webhook. */
export interface EntryWebhook {
  type: `cms.${WebhookEvent}`
  /** The id of the site's tenant. */
  site: string
  collection: string
  id: string
  version: number
  path: string | null
  /** When the write was made, or the entry's `unpublish_at` for one whose time passed: the same in a repeat. */
  at: string
}

/** The notification `@hamur/cms` adds to `@hamur/notifications`. */
export const NOTIFICATION = "cms:entry"

/** The most webhooks a site has, so the most requests one publish makes. */
export const WEBHOOKS_MAX = 10
const URL_MAX = 2048
/** The size of the key Standard Webhooks asks for, in bytes. */
const KEY_MIN = 24
const KEY_MAX = 64

const KEYS = ["id", "url", "secret", "events"]
const PURPOSE = { purpose: "hamur-cms-webhook" } as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function isSecret(value: unknown): value is string {
  const key = typeof value === "string" ? /^whsec_([A-Za-z0-9+/]+={0,2})$/.exec(value)?.[1] : undefined
  if (key === undefined) return false
  try {
    const { length } = atob(key)
    return length >= KEY_MIN && length <= KEY_MAX
  } catch {
    return false
  }
}

const isWebhook = (value: unknown): value is Webhook =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.url === "string" &&
  typeof value.secret === "string" &&
  Array.isArray(value.events)

/** The webhooks of a stored `settings`. */
export function webhooksOf(settings: Record<string, unknown>): Webhook[] {
  return Array.isArray(settings.webhooks) ? settings.webhooks.filter(isWebhook) : []
}

export const shownWebhooks = (webhooks: readonly Webhook[]): ShownWebhook[] =>
  webhooks.map(({ id, url, events }) => ({ id, url, events }))

/** A webhook that passed its checks: `secret` as it was sent, or `sealed` as it is stored. */
type Checked = Omit<Webhook, "secret"> & ({ secret: string } | { sealed: string })

function checked(value: unknown, at: string, stored: readonly Webhook[], taken: Set<string>): Checked | string {
  if (!isRecord(value)) return `${at} must be an object`
  const unknown = Object.keys(value).find((key) => !KEYS.includes(key))
  if (unknown !== undefined) return `${at} has no key ${JSON.stringify(unknown)}`
  const { id, url, secret, events } = value
  const kept = id === undefined ? undefined : stored.find((webhook) => webhook.id === id)
  if (id !== undefined && !kept) return `${at}.id is not a webhook of this site`
  if (kept && taken.has(kept.id)) return `${at}.id is used twice`
  if (kept) taken.add(kept.id)
  if (typeof url !== "string" || url.length > URL_MAX)
    return `${at}.url must be a string of at most ${URL_MAX} characters`
  const problem = urlProblem(url)
  if (problem !== undefined) return `${at}.url cannot be used: ${problem}`
  if (!(kept && secret === undefined) && !isSecret(secret))
    return `${at}.secret must be whsec_ followed by the base64 of ${KEY_MIN} to ${KEY_MAX} bytes`
  if (
    !Array.isArray(events) ||
    !events.length ||
    new Set(events).size !== events.length ||
    !events.every((event) => EVENTS.includes(event as WebhookEvent))
  )
    return `${at}.events must list "published", "unpublished" or "deleted", at least one and each once`
  return {
    id: kept?.id ?? crypto.randomUUID(),
    url: new URL(url).href,
    events: events as WebhookEvent[],
    ...(isSecret(secret) ? { secret } : { sealed: kept!.secret }),
  }
}

/**
 * The `settings.webhooks` of a save as it is stored, each secret sealed; one with the `id` of a `stored` webhook keeps its secret when
 * it sends none. The first problem is a 422 that repeats nothing of the URL but its host, since a URL may hold a token. The host is not
 * looked up: each delivery does, right before it connects.
 */
export async function checkWebhooks(value: unknown, stored: readonly Webhook[]): Promise<Webhook[]> {
  const refuse = (message: string) => createError({ status: 422, message })
  if (!Array.isArray(value)) throw refuse("settings.webhooks must be an array")
  if (value.length > WEBHOOKS_MAX)
    throw refuse(`settings.webhooks must hold at most ${WEBHOOKS_MAX} webhooks (got ${value.length})`)
  const taken = new Set<string>()
  const webhooks = value.map((one, index) => {
    const webhook = checked(one, `settings.webhooks[${index}]`, stored, taken)
    if (typeof webhook === "string") throw refuse(webhook)
    return webhook
  })
  return Promise.all(
    webhooks.map(async ({ id, url, events, ...own }) => ({
      id,
      url,
      secret: "sealed" in own ? own.sealed : await sealFor(own.secret, PURPOSE),
      events,
    })),
  )
}

/** A recipient of `notify` of `@hamur/notifications/server`. */
export interface WebhookRecipient {
  type: string
  id: string
  webhook: { url: string; secret: string }
}

export type Notify = (
  to: WebhookRecipient[],
  name: string,
  body: EntryWebhook,
  options: { queue: boolean },
) => Promise<void>

/** Queues the webhooks of a site that list the event of `body`; one the queue does not take is kept, and never thrown. */
export type SendWebhooks = (body: EntryWebhook) => Promise<void>

export interface Webhooks {
  send: SendWebhooks
  /** Queues the kept ones whose wait is over, until the time `until`. */
  again(options: { until: number }): Promise<void>
}

/** The most kept webhooks of one site a sweep takes: the first of every site, then the second of every site, and so on. */
const KEPT_PER_SITE = 20
const KEPT_PER_SWEEP = 500

const named = (site: string, id: string) => `cms: webhook ${id} of site ${site}`

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Keeps a webhook the queue did not take, without its URL or secret; one kept already stays as it is. */
async function keepWebhook(db: Database, id: string, body: EntryWebhook, now: Date): Promise<void> {
  const text = JSON.stringify(body)
  const key = await sha256(`${id}\n${text}`)
  const insert = statement((bind, dialect) => {
    const next = new Date(now.getTime() + retryWait(1).ms)
    const values = [body.site, key, id, text, 1, next, now].map(bind).join(", ")
    const conflict = dialect === "mysql" ? "ON DUPLICATE KEY UPDATE id = id" : "ON CONFLICT (tenant_id, id) DO NOTHING"
    return `INSERT INTO cms_webhook_sends (tenant_id, id, webhook_id, body, attempts, next_at, created_at) VALUES (${values}) ${conflict}`
  })
  await db.run`${insert}`
}

/** Drops the kept webhooks whose first failure is 24 hours old, with one log line per webhook. */
export async function dropOldWebhooks(
  db: Database,
  { until, log }: { until: number; log: { error(message: string): void } },
): Promise<void> {
  if (Date.now() >= until) return
  const before = new Date(Date.now() - RETRY_FOR)
  const old = await db.sql<{
    tenant_id: string
    webhook_id: string
  }>`SELECT DISTINCT tenant_id, webhook_id FROM cms_webhook_sends WHERE created_at <= ${before}`
  for (const { tenant_id: site, webhook_id: id } of old) {
    if (Date.now() >= until) return
    const { changes } =
      await db.run`DELETE FROM cms_webhook_sends WHERE tenant_id = ${site} AND webhook_id = ${id} AND created_at <= ${before}`
    log.error(`cms: gave up on webhook ${id} of site ${site} after 24 hours; events not sent: ${changes}`)
  }
}

/**
 * Each webhook is a `notify` of its own, so one the queue does not take repeats no other. The queue is used whatever
 * `notifications.queue` says: a receiver that is down must not hold up the announce.
 */
export function createWebhooks({
  database,
  notify,
  log,
}: {
  database: () => Database
  notify: Notify
  log(): { error(message: string): void; error(error: unknown, message: string): void }
}): Webhooks {
  /** The site's webhooks that list the event of `body` now. */
  const listening = async (body: EntryWebhook): Promise<Webhook[]> => {
    const row = await database().first<{
      settings: unknown
    }>`SELECT settings FROM cms_tenants WHERE id = ${body.site}`
    if (!row) return []
    const event = body.type.slice("cms.".length) as WebhookEvent
    return webhooksOf(settingsOf(row.settings)).filter(({ events }) => events.includes(event))
  }
  const queue = async ({ id, url, secret: sealed }: Webhook, body: EntryWebhook) => {
    const secret = await unsealFor<string>(sealed, PURPOSE)
    if (typeof secret !== "string") {
      log().error(
        `${named(body.site, id)} is not sent: no key in HAMUR_KEY opens its secret; save the webhook with a new one`,
      )
      return
    }
    const recipient = { type: "CmsWebhook", id: `${body.site}/${id}`, webhook: { url, secret } }
    await notify([recipient], NOTIFICATION, body, { queue: true })
  }
  return {
    async send(body) {
      await Promise.all(
        (await listening(body)).map(async (webhook) => {
          try {
            await queue(webhook, body)
          } catch (error) {
            const { id } = webhook
            log().error(
              error,
              `${named(body.site, id)} could not be queued; cms:due tries again in ${retryWait(1).text}`,
            )
            await keepWebhook(database(), id, body, new Date())
          }
        }),
      )
    },
    async again({ until }) {
      if (Date.now() >= until) return
      const db = database()
      const rows = await db.sql<{
        tenant_id: string
        id: string
        webhook_id: string
        body: string
        attempts: number | string
      }>`SELECT tenant_id, id, webhook_id, body, attempts FROM (SELECT tenant_id, id, webhook_id, body, attempts, next_at, ROW_NUMBER() OVER (PARTITION BY tenant_id ORDER BY next_at, id) AS place FROM cms_webhook_sends WHERE next_at <= ${new Date()}) due WHERE place <= ${KEPT_PER_SITE} ORDER BY place, next_at, tenant_id LIMIT ${KEPT_PER_SWEEP}`
      for (const row of rows) {
        if (Date.now() >= until) return
        const body = JSON.parse(row.body) as EntryWebhook
        const webhook = (await listening(body)).find(({ id }) => id === row.webhook_id)
        try {
          if (webhook) await queue(webhook, body)
        } catch {
          const attempts = Number(row.attempts) + 1
          const next = new Date(Date.now() + retryWait(attempts).ms)
          await db.run`UPDATE cms_webhook_sends SET attempts = ${attempts}, next_at = ${next} WHERE tenant_id = ${row.tenant_id} AND id = ${row.id}`
          continue
        }
        await db.run`DELETE FROM cms_webhook_sends WHERE tenant_id = ${row.tenant_id} AND id = ${row.id}`
      }
    },
  }
}
