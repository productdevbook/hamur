import * as React from 'react'
import { DataTable } from '@hamur/ui-react/data-table'
import { Pagination } from '@hamur/ui-react/pagination'
import { play } from '../play'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  value: `INV-${1001 + i}`,
  customer: ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger'][i % 5],
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

export default function DataTablePaginationExample() {
  const [page, setPage] = React.useState(1)
  const rows = invoices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return (
    <div className="stack">
      <DataTable.Root className="data-table" aria-label="Invoices" grid {...play('Root')}>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader className="data-table-head">Invoice</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Customer</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head data-table-number">
              Amount
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          {rows.map((invoice) => (
            <DataTable.Row key={invoice.value} value={invoice.value} className="data-table-row">
              <DataTable.RowHeader className="data-table-cell" {...play('RowHeader')}>
                {invoice.value}
              </DataTable.RowHeader>
              <DataTable.Cell className="data-table-cell" {...play('Cell')}>
                {invoice.customer}
              </DataTable.Cell>
              <DataTable.Cell className="data-table-cell data-table-number">
                {invoice.amount}
              </DataTable.Cell>
            </DataTable.Row>
          ))}
        </DataTable.Body>
      </DataTable.Root>
      <Pagination.Root
        className="pagination pagination-compact"
        aria-label="Invoice pages"
        itemCount={invoices.length}
        pageSize={PAGE_SIZE}
        value={page}
        onValueChange={setPage}
      >
        <Pagination.Previous className="pagination-control">‹</Pagination.Previous>
        <Pagination.Value className="pagination-value" />
        <Pagination.Next className="pagination-control">›</Pagination.Next>
      </Pagination.Root>
    </div>
  )
}
