import { DiagnosticError } from "hamur/server/internal"
import type { Logger } from "hamur/server"
import type { Delivery, DeliveryRecord, MailMessage, NotificationOptions, Recipient, WebhookTarget } from "../types.ts"
import type { openTopic } from "./broadcast.ts"
import type { Inbox } from "./inbox.ts"
import { HAMUR_E6812 } from "../diagnostics/HAMUR_E6812.ts"

/** What performing a delivery takes. */
export interface DeliverDeps {
  /** The definition of a notification; rejects for an unknown name. */
  load: (name: string) => Promise<NotificationOptions<unknown, unknown>>
  deliverMail: (
    message: MailMessage,
    delivery: { id: string; site?: string; queued: boolean },
    log: Pick<Logger, "error">,
  ) => Promise<Error | undefined>
  storeRow: Inbox["add"]
  /** Rejects for a recipient that can have no topic. */
  openTopic: (to: Recipient) => Promise<ReturnType<typeof openTopic>>
  /** `notifications.webhook`. */
  webhook?: WebhookTarget
  postWebhook: (target: WebhookTarget, id: string, body: string) => Promise<void>
  /** Set in a test build. */
  record?: (delivery: DeliveryRecord) => Promise<void>
}

/** `webhook to Tenant::"9"`. */
export const shownDelivery = ({ channel, to }: Pick<Delivery, "channel" | "to">): string =>
  `${channel} to ${to.type}::${JSON.stringify(to.id)}`

/** One delivery. It resolves to the failure of a mail that may have arrived all the same, which must not be sent again. */
export async function deliver(
  deps: DeliverDeps,
  { id, name, channel, to, input, site, webhook = deps.webhook }: Delivery,
  queued: boolean,
  log: Pick<Logger, "error">,
): Promise<Error | undefined> {
  const payload: unknown = await (await deps.load(name))[channel]?.(input, to)
  if (payload === undefined)
    throw new DiagnosticError(HAMUR_E6812, { text: `${channel}() of the notification gave nothing to send` })
  await deps.record?.({ name, channel, recipient: { type: to.type, id: to.id }, payload })
  if (channel === "mail") {
    const message = { ...(payload as Omit<MailMessage, "to">), to: to.email! }
    return deps.deliverMail(message, { id, queued, ...(site === undefined ? {} : { site }) }, log)
  }
  if (channel === "database") {
    await deps.storeRow({ id, name, to, payload })
    return undefined
  }
  if (deps.record) return undefined
  if (channel === "broadcast") {
    const send = await deps.openTopic(to)
    await send({ notification: name, data: payload })
    return undefined
  }
  if (!webhook) throw new Error("the recipient has no webhook")
  await deps.postWebhook(webhook, id, JSON.stringify(payload))
  return undefined
}
