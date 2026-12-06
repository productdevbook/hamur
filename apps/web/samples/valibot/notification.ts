import { defineNotification } from "@hamur/notifications/server"
import * as v from "valibot"

export default defineNotification({
  input: v.object({
    invoiceId: v.pipe(v.string(), v.regex(/^[\w-]{1,40}$/, "invoiceId is not an invoice id")),
    amount: v.pipe(v.number(), v.minValue(0)),
  }),
  mail: ({ invoiceId, amount }) => ({
    subject: `Invoice ${invoiceId} is paid`,
    template: "InvoicePaid",
    props: { invoiceId, amount },
  }),
})
