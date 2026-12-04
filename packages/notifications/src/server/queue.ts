import { sealFor, unsealFor } from "hamur/server/internal"
import type { Delivery, WebhookTarget } from "../types.ts"

const PURPOSE = "hamur-notifications"

/** The payload of `notifications:deliver`: the recipient's webhook is sealed, so a queue's record shows neither its secret nor a token in its URL. */
export interface QueuedDelivery extends Omit<Delivery, "webhook"> {
  webhook?: string
}

export async function packDelivery({ webhook, ...delivery }: Delivery): Promise<QueuedDelivery> {
  if (!webhook) return delivery
  const { url, secret } = webhook
  return { ...delivery, webhook: await sealFor({ url, secret }, { purpose: PURPOSE }) }
}

export async function unpackDelivery({ webhook, ...delivery }: QueuedDelivery): Promise<Delivery> {
  if (webhook === undefined) return delivery
  const opened = await unsealFor<WebhookTarget>(webhook, { purpose: PURPOSE })
  if (!opened) throw new Error("the recipient's webhook was queued under another HAMUR_KEY")
  return { ...delivery, webhook: opened }
}
