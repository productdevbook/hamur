import * as React from 'react'
import { Pagination } from '@hamur/ui-react/pagination'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  id: `INV-${1001 + i}`,
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

export default function PaginationCompactExample() {
  const [page, setPage] = React.useState(1)
  const rows = invoices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return (
    <div className="stack">
      <table className="pagination-table">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.id}</td>
              <td>{row.amount}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination.Root
        className="pagination pagination-compact"
        aria-label="Invoice pages"
        itemCount={invoices.length}
        pageSize={PAGE_SIZE}
        value={page}
        onValueChange={setPage}
      >
        <Pagination.First className="pagination-control">«</Pagination.First>
        <Pagination.Previous className="pagination-control">‹</Pagination.Previous>
        <Pagination.Value className="pagination-value" />
        <Pagination.Next className="pagination-control">›</Pagination.Next>
        <Pagination.Last className="pagination-control">»</Pagination.Last>
      </Pagination.Root>
    </div>
  )
}
