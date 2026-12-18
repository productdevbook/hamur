import type { StandardSchemaV1 } from "hamur/server"
import { defineNotification } from "@hamur/notifications/server"
import type { EntryWebhook } from "../webhooks.ts"

/** The CMS builds the body itself, so nothing is left to check. */
const input: StandardSchemaV1<EntryWebhook, EntryWebhook> = {
  "~standard": { version: 1, vendor: "@hamur/cms", validate: (value) => ({ value: value as EntryWebhook }) },
}

const notification: ReturnType<typeof defineNotification<EntryWebhook>> = defineNotification({
  input,
  webhook: (body) => body,
})

export default notification
