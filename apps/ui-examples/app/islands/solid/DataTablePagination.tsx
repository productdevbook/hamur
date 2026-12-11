import { createSignal, For } from 'solid-js'
import { DataTable } from '@hamur/ui-solid/data-table'
import { Pagination } from '@hamur/ui-solid/pagination'
import { play } from './_play'

const PAGE_SIZE = 5
const invoices = Array.from({ length: 23 }, (_, i) => ({
  value: `INV-${1001 + i}`,
  customer: ['Ada', 'Grace', 'Alan', 'Katherine', 'Edsger'][i % 5],
  amount: `$${(120 + i * 15).toFixed(2)}`,
}))

export default function DataTablePaginationExample() {
  const [page, setPage] = createSignal(1)
  const rows = () => invoices.slice((page() - 1) * PAGE_SIZE, page() * PAGE_SIZE)
  return (
    <div class="stack">
      <DataTable.Root class="data-table" aria-label="Invoices" grid {...play('Root')}>
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader class="data-table-head">Invoice</DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head">Customer</DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head data-table-number">
              Amount
            </DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          <For each={rows()}>
            {(invoice) => (
              <DataTable.Row value={invoice.value} class="data-table-row">
                <DataTable.RowHeader class="data-table-cell" {...play('RowHeader')}>
                  {invoice.value}
                </DataTable.RowHeader>
                <DataTable.Cell class="data-table-cell" {...play('Cell')}>
                  {invoice.customer}
                </DataTable.Cell>
                <DataTable.Cell class="data-table-cell data-table-number">
                  {invoice.amount}
                </DataTable.Cell>
              </DataTable.Row>
            )}
          </For>
        </DataTable.Body>
      </DataTable.Root>
      <Pagination.Root
        class="pagination pagination-compact"
        aria-label="Invoice pages"
        itemCount={invoices.length}
        pageSize={PAGE_SIZE}
        value={page()}
        onValueChange={(next: number) => setPage(next)}
      >
        <Pagination.Previous class="pagination-control">‹</Pagination.Previous>
        <Pagination.Value class="pagination-value" />
        <Pagination.Next class="pagination-control">›</Pagination.Next>
      </Pagination.Root>
    </div>
  )
}
