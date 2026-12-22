// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/notifications
declare module "@hamur/notifications" {
  export interface HamurNotifications {}
  type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  export type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  export interface NotificationRow {
    id: string
    notification: NotificationName
    data: unknown
    readAt: Date | null
    createdAt: Date
  }
  export interface NotificationsConfig {
    queue?: boolean
    webhook?: {
      url: string
      secret: EnvRef
    }
    table?: string
    connection?: string
  }
  export interface Recipient {
    type: string
    id: string
    email?: MailAddress
    webhook?: WebhookTarget
    prefs?: Record<string, unknown>
  }
  interface WebhookTarget {
    url: string
    secret: EnvRef | string
  }
  export function addNotification(name: string, path: string): void
  const _default: import("hamur/kit").HamurModule<NotificationsConfig, NotificationsConfig>
  export { _default as default }
}

// @hamur/notifications/server
declare module "@hamur/notifications/server" {
  const CHANNELS: readonly ["mail", "database", "broadcast", "webhook"]
  interface HamurNotifications {}
  type MailAddress =
    | string
    | {
        name?: string
        address: string
      }
  interface MailMessage {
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
    attachments?: Array<{
      filename: string
      content: Uint8Array | Blob | string
      contentType?: string
      cid?: string
    }>
    headers?: Record<string, string>
    tags?: string[]
  }
  export interface Notification<In = unknown> {
    readonly "~types"?: {
      input: In
    }
  }
  type NotificationChannel = (typeof CHANNELS)[number]
  type NotificationInput<N> = N extends keyof HamurNotifications
    ? HamurNotifications[N] extends {
        input: infer I
      }
      ? I
      : unknown
    : unknown
  type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  interface NotificationOptions<In, Out> {
    input: StandardSchemaV1<In, Out>
    mail?: (input: Out, to: Recipient) => Omit<MailMessage, "to">
    database?: (input: Out, to: Recipient) => unknown
    broadcast?: (input: Out, to: Recipient) => unknown
    webhook?: (input: Out, to: Recipient) => unknown
    via?: (to: Recipient, input: Out) => readonly NotificationChannel[]
  }
  interface NotificationRow {
    id: string
    notification: NotificationName
    data: unknown
    readAt: Date | null
    createdAt: Date
  }
  interface Recipient {
    type: string
    id: string
    email?: MailAddress
    webhook?: WebhookTarget
    prefs?: Record<string, unknown>
  }
  interface WebhookTarget {
    url: string
    secret: EnvRef | string
  }
  export function defineNotification<In, Out = In>(options: NotificationOptions<In, Out>): Notification<In>
  export function listNotifications(
    to: Pick<Recipient, "type" | "id">,
    options?: {
      unread?: boolean
      limit?: number
      cursor?: string
    },
  ): Promise<CursorPage<NotificationRow>>
  export function markNotificationsRead(
    to: Pick<Recipient, "type" | "id">,
    ids: readonly string[] | "all",
  ): Promise<number>
  export function notificationTopic(to: Pick<Recipient, "type" | "id">): string
  export function notify<N extends NotificationName>(
    to: Recipient | readonly Recipient[],
    name: N,
    input: NotificationInput<N>,
    options?: {
      queue?: boolean
      id?: string
    },
  ): Promise<void>
}

// @hamur/notifications/test
declare module "@hamur/notifications/test" {
  const CHANNELS: readonly ["mail", "database", "broadcast", "webhook"]
  interface DeliveryRecord {
    name: string
    channel: NotificationChannel
    recipient: {
      type: string
      id: string
    }
    payload: unknown
  }
  interface HamurNotifications {}
  type NotificationChannel = (typeof CHANNELS)[number]
  type NotificationName = keyof HamurNotifications extends never ? string : keyof HamurNotifications & string
  export function sentNotifications(options?: { name?: NotificationName }): Promise<DeliveryRecord[]>
}
