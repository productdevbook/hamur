/// <reference path="../env.d.ts" />
import { queue } from "#hamur/notifications/config"
import { useEvent, useLogger, useSiteConfig, type CursorPage, type TaskName } from "hamur/server"
import { prepareEnqueue, DiagnosticError } from "hamur/server/internal"
import type {
  Notification,
  NotificationInput,
  NotificationName,
  NotificationOptions,
  NotificationRow,
  Recipient,
} from "../types.ts"
import { createNotify } from "./notify.ts"
import { packDelivery } from "./queue.ts"
import { deliverDeps, useInbox } from "./runtime.ts"
import { HAMUR_E6821 } from "../diagnostics/HAMUR_E6821.ts"
import { HAMUR_E6822 } from "../diagnostics/HAMUR_E6822.ts"

/** A string, since `TaskName` holds the task only in an app with `@hamur/notifications`. */
const TASK: string = "notifications:deliver"
const KEYS = ["input", "via", "mail", "database", "broadcast", "webhook"]

function requestSite(): string | undefined {
  try {
    return useSiteConfig(useEvent()).url
  } catch {
    return undefined
  }
}

const send = createNotify({
  ...deliverDeps,
  queue,
  pack: packDelivery,
  prepare: (delivery) => prepareEnqueue(TASK as TaskName, delivery as never),
  site: requestSite,
  log: useLogger,
})

/** The default export of a file of `server/notifications/`; its channels are the keys among `mail`, `database`, `broadcast` and `webhook`. */
export function defineNotification<In, Out = In>(options: NotificationOptions<In, Out>): Notification<In> {
  for (const key of Object.keys(options))
    if (!KEYS.includes(key)) throw new DiagnosticError(HAMUR_E6821, { key: JSON.stringify(key), KEYS: KEYS.join(", ") })
  if (typeof options.input?.["~standard"]?.validate !== "function")
    throw new DiagnosticError(HAMUR_E6822, { subject: "defineNotification input", expected: "a Standard Schema" })
  return options as unknown as Notification<In>
}

/** Tells each recipient through the notification's channels, one queued delivery per recipient and channel. */
export function notify<N extends NotificationName>(
  to: Recipient | readonly Recipient[],
  name: N,
  input: NotificationInput<N>,
  options?: {
    queue?: boolean
    /** Names the fact the call tells. A call with the same `id` repeats it: each delivery has the id it had before. */
    id?: string
  },
): Promise<void> {
  return send(to, name, input, options)
}

export { notificationTopic } from "./topic.ts"
export type { Notification } from "../types.ts"

/** A page of the notifications the database channel keeps for `to`, the newest first. */
export async function listNotifications(
  to: Pick<Recipient, "type" | "id">,
  options?: { unread?: boolean; limit?: number; cursor?: string },
): Promise<CursorPage<NotificationRow>> {
  return (await useInbox("listNotifications")).list(to, options)
}

/** Marks unread notifications of `to` read, and no one else's; resolves to how many it marked. */
export async function markNotificationsRead(
  to: Pick<Recipient, "type" | "id">,
  ids: readonly string[] | "all",
): Promise<number> {
  return (await useInbox("markNotificationsRead")).markRead(to, ids)
}
