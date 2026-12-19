import { notify } from "@hamur/notifications/server"

interface Invoice {
  id: string
  amount: number
  customer: { id: string; email: string }
}

export async function announcePaid({ id, amount, customer }: Invoice): Promise<void> {
  const to = { type: "Customer", id: customer.id, email: customer.email }
  await notify(to, "invoice-paid", { invoiceId: id, amount }, { id: `invoice-paid:${id}` })
}
