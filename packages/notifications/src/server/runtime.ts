/// <reference path="../env.d.ts" />
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6804 } from "../diagnostics/HAMUR_E6804.ts"
import {
  loadBroadcast,
  loadDatabase,
  loadMail,
  loadRecord,
  notifications,
  recordFile,
  webhook,
} from "#hamur/notifications/config"
import type { DeliveryRecord, NotificationOptions } from "../types.ts"
import type { DeliverDeps } from "./deliver.ts"
import type { Inbox } from "./inbox.ts"
import { postWebhook } from "./webhook.ts"
import { HAMUR_E6813 } from "../diagnostics/HAMUR_E6813.ts"
import { HAMUR_E6814 } from "../diagnostics/HAMUR_E6814.ts"

/** The rows of the database channel, imported at the first use. */
export async function useInbox(caller: string): Promise<Inbox> {
  if (!loadDatabase)
    throw new DiagnosticError(HAMUR_E6813, { text: `${caller} needs a notification with the database channel` })
  return (await loadDatabase()).inbox
}

/** What a delivery in the call and the task `notifications:deliver` share. */
export const deliverDeps: DeliverDeps = {
  async load(name) {
    if (!Object.hasOwn(notifications, name))
      throw new DiagnosticError(HAMUR_E6814, {
        text: `Notification ${JSON.stringify(name)} not found (notifications: ${Object.keys(notifications).join(", ") || "none"})`,
      })
    return (await notifications[name]!()).default as NotificationOptions<unknown, unknown>
  },
  async deliverMail(message, delivery, log) {
    if (!loadMail) throw new DiagnosticError(HAMUR_E6804, { place: "" })
    return (await loadMail()).deliverMail(message, delivery, log)
  },
  storeRow: async (delivery) => (await useInbox("The delivery")).add(delivery),
  openTopic: async (to) => (await loadBroadcast!()).openTopic(to),
  ...(webhook ? { webhook } : {}),
  postWebhook,
  ...(loadRecord
    ? { record: async (delivery: DeliveryRecord) => (await loadRecord!()).record(recordFile, delivery) }
    : {}),
}
