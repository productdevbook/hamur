export interface Payment {
  id: string
  amount: number
  status: 'pending' | 'processing' | 'success' | 'failed'
  email: string
}

export type PaymentSort = { column: string; direction: 'ascending' | 'descending' } | null

export const payments: Payment[] = [
  { id: 'm5gr84i9', amount: 316, status: 'success', email: 'ken99@example.com' },
  { id: '3u1reuv4', amount: 242, status: 'success', email: 'Abe45@example.com' },
  { id: 'derv1ws0', amount: 837, status: 'processing', email: 'Monserrat44@example.com' },
  { id: '5kma53ae', amount: 874, status: 'success', email: 'Silas22@example.com' },
  { id: 'bhqecj4p', amount: 721, status: 'failed', email: 'carmella@example.com' },
]

export const columns = [
  { value: 'status', label: 'Status' },
  { value: 'email', label: 'Email' },
  { value: 'amount', label: 'Amount' },
]

/** What the app does with its own rows: filters by email, sorts, then takes the page. */
export function view(query: string, sort: PaymentSort, page: number, pageSize: number) {
  const key = sort?.column as 'status' | 'email' | 'amount' | undefined
  const order = sort?.direction === 'descending' ? -1 : 1
  const filtered = payments
    .filter((payment) => payment.email.toLowerCase().includes(query.toLowerCase()))
    .toSorted((a, b) =>
      key === undefined
        ? 0
        : key === 'amount'
          ? (a.amount - b.amount) * order
          : a[key].localeCompare(b[key]) * order,
    )
  return { filtered, rows: filtered.slice((page - 1) * pageSize, page * pageSize) }
}
