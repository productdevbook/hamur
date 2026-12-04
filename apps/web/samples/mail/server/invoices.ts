import { notify } from "@hamur/notifications/server"

interface Customer {
  id: string
  email: string
  mailOptOut: boolean
}

const customers = new Map<string, Customer>([
  ["c1", { id: "c1", email: "ada@example.com", mailOptOut: false }],
  ["c2", { id: "c2", email: "bob@example.com", mailOptOut: true }],
])

const invoices = new Map([
  ["2026-14", { amount: 90, customer: "c1" }],
  ["2026-15", { amount: 40, customer: "c2" }],
])

function ownerOf(invoiceId: string) {
  const invoice = invoices.get(invoiceId)
  const customer = invoice && customers.get(invoice.customer)
  if (!invoice || !customer) throw new Error(`Invoice ${invoiceId} not found`)
  return { invoice, customer }
}

export async function announcePaid(invoiceId: string): Promise<void> {
  const { invoice, customer } = ownerOf(invoiceId)
  await notify({ type: "Customer", id: customer.id, email: customer.email }, "invoice-paid", {
    invoiceId,
    amount: invoice.amount,
  })
}

export async function announceOverdue(invoiceId: string, days: number): Promise<void> {
  const { customer } = ownerOf(invoiceId)
  await notify(
    { type: "Customer", id: customer.id, email: customer.email, prefs: { mail: !customer.mailOptOut } },
    "invoice-overdue",
    { invoiceId, days },
  )
}
