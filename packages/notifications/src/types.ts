import type { EnvRef } from "hamur"
import type { StandardSchemaV1 } from "hamur/server"
import type { HamurNotifications } from "./index.ts"

/** A mail address as `@hamur/mail` takes it, declared here so that an app without that module still type checks. */
export type MailAddress = string | { name?: string; address: string }

/** The message `@hamur/mail` sends; its templates are typed by that module, which this package does not import. */
export interface MailMessage {
  to: MailAddress | MailAddress[]
  cc?: MailAddress | MailAddress[]
  bcc?: MailAddress | MailAddress[]
  from?: MailAddress
  replyTo?: MailAddress
  subject: string
  template?: string
  props?: unknown
  html?: string
  text?: string
  attachments?: Array<{ filename: string; content: Uint8Array | Blob | string; contentType?: string; cid?: string }>
  headers?: Record<string, string>
  tags?: string[]
}

/** In the order a notification's deliveries are made. */
export const CHANNELS = ["mail", "database", "broadcast", "webhook"] as const

export type NotificationChannel = (typeof CHANNELS)[number]

export interface WebhookTarget {
  url: string
  /** A Standard Webhooks secret, `whsec_…`. */
  secret: EnvRef | string
}

export interface Recipient {
  /** An entity type name, such as `User`. */
  type: string
  id: string
  email?: MailAddress
  /** The recipient's own endpoint; default `notifications.webhook`. */
  webhook?: WebhookTarget
  /** Read by `via()`. */
  prefs?: Record<string, unknown>
}

export interface NotificationsConfig {
  /** Default true: `notify` queues one task per delivery. */
  queue?: boolean
  /** The endpoint of a recipient without one. */
  webhook?: { url: string; secret: EnvRef }
  /** The table of the database channel; default `"notifications"`. */
  table?: string
  /** The connection of `db.connections` that has the table; default `"default"`. */
  connection?: string
}

export type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string

export type NotificationInput<N> = N extends keyof HamurNotifications
  ? HamurNotifications[N] extends { input: infer I }
    ? I
    : unknown
  : unknown

/** What `defineNotification` takes; a channel's function gets the validated input and the recipient without its `webhook`. */
export interface NotificationOptions<In, Out> {
  input: StandardSchemaV1<In, Out>
  mail?: (input: Out, to: Recipient) => Omit<MailMessage, "to">
  database?: (input: Out, to: Recipient) => unknown
  broadcast?: (input: Out, to: Recipient) => unknown
  webhook?: (input: Out, to: Recipient) => unknown
  via?: (to: Recipient, input: Out) => readonly NotificationChannel[]
}

/** A notification; `In` is what `notify` takes. */
export interface Notification<In = unknown> {
  /** Types only: never set. */
  readonly "~types"?: { input: In }
}

/** A notification of the database channel, as `listNotifications` returns it. */
export interface NotificationRow {
  id: string
  notification: NotificationName
  /** What the notification's `database` function returned. */
  data: unknown
  readAt: Date | null
  createdAt: Date
}

/** One (recipient, channel) of a `notify` call. */
export interface Delivery {
  /** A UUID v7, or the v8 made from the `id` of the call, the same on every attempt: the `webhook-id`, the row's `id`, and the left side of a mail's Message-ID. */
  id: string
  name: string
  channel: NotificationChannel
  /** Without `webhook`. */
  to: Recipient
  input: unknown
  webhook?: WebhookTarget
  /** The `site.url` of the request `notify` was called in, a tenant's own with `site.tenants`; a mail links to it. */
  site?: string
}

/** A line of `notifications.jsonl` in a test build. */
export interface DeliveryRecord {
  name: string
  channel: NotificationChannel
  recipient: { type: string; id: string }
  payload: unknown
}
