import { defineNotification } from "@hamur/notifications/server"
import { schema } from "../schema.ts"

export default defineNotification({
  input: schema<{ invoiceId: string; days: number }>((value) => {
    const { invoiceId, days } = (value ?? {}) as { invoiceId?: unknown; days?: unknown }
    if (typeof invoiceId !== "string" || !/^[\w-]{1,40}$/.test(invoiceId)) return "invoiceId is not an invoice id"
    if (typeof days !== "number" || !Number.isInteger(days) || days < 1) return "days must be a whole number"
    return { invoiceId, days }
  }),
  mail: ({ invoiceId, days }) => ({
    subject: `Invoice ${invoiceId} is ${days} days overdue`,
    template: "InvoiceOverdue",
    props: { invoiceId, days },
  }),
  webhook: ({ invoiceId, days }) => ({ type: "invoice.overdue", invoiceId, days }),
  via: (to) => (to.prefs?.mail === false ? ["webhook"] : ["mail", "webhook"]),
})
