declare module "#hamur/notifications/config" {
  /** `notifications.queue`. */
  export const queue: boolean
  /** `notifications.webhook`. */
  export const webhook: import("./types.ts").WebhookTarget | undefined
  /** Notification name → its file of `server/notifications/`, whose default export is `defineNotification(…)`. */
  export const notifications: Record<string, () => Promise<{ default: unknown }>>
  /** The sender of `@hamur/mail`; `undefined` without the module or without a mail channel. */
  export const loadMail:
    | (() => Promise<{
        deliverMail(
          message: import("@hamur/mail").MailMessage,
          delivery: { id: string; site?: string; queued: boolean },
          log: Pick<import("hamur/server").Logger, "error">,
        ): Promise<Error | undefined>
      }>)
    | undefined
  /** The rows of the database channel; `undefined` in an app without one. */
  export const loadDatabase: (() => Promise<{ inbox: import("./server/inbox.ts").Inbox }>) | undefined
  /** The topics of the broadcast channel; `undefined` in an app without one. */
  export const loadBroadcast: (() => Promise<typeof import("./server/broadcast.ts")>) | undefined
  /** A build of `hamur/test`, which records each delivery; `undefined` in every other. */
  export const loadRecord:
    (() => Promise<{ record(file: string, delivery: import("./types.ts").DeliveryRecord): Promise<void> }>) | undefined
  export const recordFile: string
}
