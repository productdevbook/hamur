import type { Database } from "@hamur/db"
import { createError } from "hamur/server"
import { sealFor, unsealFor, urlProblem } from "hamur/server/internal"
import { claimRetry, dropRetry, dueRetries, keepRetry, retryId, retryWait, RETRY_FOR } from "./retries.ts"
import { timeOf } from "./publish.ts"
import { sharedOf } from "./shared.ts"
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
  /** Where visitors read the entry, or last read it when it is no longer public. */
  path: string | null
  /** The other addresses they read it at since the write before, oldest first; none for a delete. */
  previousPaths: string[]
  /** When the write was made, or the entry's `unpublish_at` for one whose time passed: the same in a repeat. */
  at: string
}

/** The body a row of `cms_retries` keeps; one kept before bodies had `previousPaths` gets an empty list, where a new body has it. */
function bodyOf(row: { body: string }): EntryWebhook {
  const { previousPaths = [], at, ...body } = JSON.parse(row.body) as EntryWebhook
  return { ...body, previousPaths, at }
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
  options: { queue: boolean; id: string },
) => Promise<void>

/** Queues the webhooks of a site that list the event of `body`; one the queue does not take is kept, and never thrown. */
export type SendWebhooks = (body: EntryWebhook) => Promise<void>

export interface Webhooks {
  send: SendWebhooks
  /** Queues the ones `db` keeps whose wait is over, until the time `until`. */
  again(options: { until: number; db?: Database }): Promise<void>
}

const named = (site: string, id: string) => `cms: webhook ${id} of site ${site}`

/**
 * Each webhook is a `notify` of its own, so one the queue does not take repeats no other. The queue is used whatever
 * `notifications.queue` says: a receiver that is down must not hold up the announce. The whole body is the id of the fact, since a
 * publish over a file entry and its end have one type and version.
 */
export function createWebhooks({
  database,
  notify,
  log,
}: {
  /** The database of `tenant`, the shared one without it. */
  database: (tenant?: string) => Database | Promise<Database>
  notify: Notify
  log(): { error(message: string): void; error(error: unknown, message: string): void }
}): Webhooks {
  /** The site's webhooks that list the event of `body` now. */
  const listening = async (body: EntryWebhook): Promise<Webhook[]> => {
    const row = await sharedOf(await database()).first<{
      settings: unknown
    }>`SELECT settings FROM cms_tenants WHERE id = ${body.site}`
    if (!row) return []
    const event = body.type.slice("cms.".length) as WebhookEvent
    return webhooksOf(settingsOf(row.settings)).filter(({ events }) => events.includes(event))
  }
  /** `false` when `isDue` no longer holds right before the queue would get it. */
  const queue = async (
    { id, url, secret: sealed }: Webhook,
    body: EntryWebhook,
    isDue = () => true,
  ): Promise<boolean> => {
    const secret = await unsealFor<string>(sealed, PURPOSE)
    if (typeof secret !== "string") {
      log().error(
        `${named(body.site, id)} is not sent: no key in HAMUR_KEY opens its secret; save the webhook with a new one`,
      )
      return true
    }
    if (!isDue()) return false
    const recipient = { type: "CmsWebhook", id: `${body.site}/${id}`, webhook: { url, secret } }
    await notify([recipient], NOTIFICATION, body, { queue: true, id: JSON.stringify(body) })
    return true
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
            const text = JSON.stringify(body)
            await keepRetry(await database(body.site), { tenant: body.site, id: await retryId(id, text) }, id, text)
          }
        }),
      )
    },
    async again({ until, db: given }) {
      if (Date.now() >= until) return
      const db = given ?? (await database())
      for (const row of await dueRetries(db, "webhooks")) {
        if (Date.now() >= until) return
        const body = bodyOf(row)
        const webhook = (await listening(body)).find(({ id }) => id === row.what)
        if (Date.now() >= until) return
        const isDue = () => Date.now() < until && Date.now() - timeOf(row.created_at) < RETRY_FOR
        try {
          // one past its 24 hours stays for the next sweep, which drops it with the line that says so
          if (webhook && !(await queue(webhook, body, isDue))) continue
        } catch {
          await claimRetry(db, row)
          continue
        }
        await dropRetry(db, { tenant: row.tenant_id, id: row.id })
      }
    },
  }
}
