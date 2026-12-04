import { defineNotification } from "@hamur/notifications/server"
import { schema } from "../schema.ts"

export default defineNotification({
  input: schema<{ invoiceId: string; amount: number }>((value) => {
    const { invoiceId, amount } = (value ?? {}) as { invoiceId?: unknown; amount?: unknown }
    if (typeof invoiceId !== "string" || !/^[\w-]{1,40}$/.test(invoiceId)) return "invoiceId is not an invoice id"
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return "amount must be a number"
    return { invoiceId, amount }
  }),
  mail: ({ invoiceId, amount }) => ({
    subject: `Invoice ${invoiceId} is paid`,
    template: "InvoicePaid",
    props: { invoiceId, amount },
  }),
  database: ({ invoiceId, amount }) => ({ title: `Invoice ${invoiceId} was paid`, amount }),
  broadcast: ({ invoiceId }) => ({ invoiceId }),
})
