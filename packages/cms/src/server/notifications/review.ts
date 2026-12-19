import type { StandardSchemaV1 } from "hamur/server"
import { defineNotification, type Notification } from "@hamur/notifications/server"
import { reviewMail } from "../review-mail.ts"
import type { ReviewNotice } from "../review-notice.ts"

/** The CMS builds the notice itself, so nothing is left to check. */
const input: StandardSchemaV1<ReviewNotice, ReviewNotice> = {
  "~standard": { version: 1, vendor: "@hamur/cms", validate: (value) => ({ value: value as ReviewNotice }) },
}

export default defineNotification({
  input,
  mail: (notice) => ({ ...(notice.from === undefined ? {} : { from: notice.from }), ...reviewMail(notice) }),
}) as Notification<ReviewNotice>
