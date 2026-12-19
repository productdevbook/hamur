import { defineNotification, type Notification } from "@hamur/notifications/server"
import * as v from "valibot"

export default defineNotification({
  input: v.object({
    kind: v.picklist(["requested", "approved", "changes"]),
    title: v.string(),
    note: v.optional(v.string()),
    url: v.optional(v.string()),
  }),
  database: ({ kind, title, note, url }) => ({ kind, title, note, url }),
}) as Notification<{ kind: "requested" | "approved" | "changes"; title: string; note?: string; url?: string }>
