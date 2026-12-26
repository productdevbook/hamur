import * as React from 'react'
import {
  DataTable,
  DataTableBody,
  DataTableCaption,
  DataTableCell,
  DataTableColumnHeader,
  DataTableEmpty,
  DataTableHeader,
  DataTablePagination,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
  DataTableSortTrigger,
  DataTableViewOptions,
} from '@hamur/ui/react/data-table'
import { Input } from '@hamur/ui/react/input'

interface Payment {
  id: string
  amount: number
  status: 'pending' | 'processing' | 'success' | 'failed'
  email: string
}

const payments: Payment[] = [
  { id: 'm5gr84i9', amount: 316, status: 'success', email: 'ken99@example.com' },
  { id: '3u1reuv4', amount: 242, status: 'success', email: 'Abe45@example.com' },
  { id: 'derv1ws0', amount: 837, status: 'processing', email: 'Monserrat44@example.com' },
  { id: '5kma53ae', amount: 874, status: 'success', email: 'Silas22@example.com' },
  { id: 'bhqecj4p', amount: 721, status: 'failed', email: 'carmella@example.com' },
  { id: 'q8n2w1lx', amount: 129, status: 'pending', email: 'jordan.lee@example.com' },
  { id: 'v3k9p0za', amount: 455, status: 'success', email: 'mira@example.com' },
  { id: 't6y4r2sd', amount: 980, status: 'processing', email: 'oscar.b@example.com' },
  { id: 'h1j7f5gc', amount: 64, status: 'failed', email: 'nina_k@example.com' },
  { id: 'c2x8m6nb', amount: 512, status: 'success', email: 'theo@example.com' },
  { id: 'e9u3i7op', amount: 333, status: 'pending', email: 'liv.w@example.com' },
  { id: 'r5t1y9ui', amount: 701, status: 'success', email: 'sam.r@example.com' },
]

const columns = [
  { value: 'status', label: 'Status' },
  { value: 'email', label: 'Email' },
  { value: 'amount', label: 'Amount' },
]

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

type Sort = { column: string; direction: 'ascending' | 'descending' } | null

function ordered(rows: Payment[], sort: Sort) {
  if (!sort) {
    return rows
  }
  const key = sort.column as 'status' | 'email' | 'amount'
  const order = sort.direction === 'ascending' ? 1 : -1
  return [...rows].sort((a, b) =>
    key === 'amount' ? (a.amount - b.amount) * order : a[key].localeCompare(b[key]) * order,
  )
}

export default function DataTableDemo() {
  const [query, setQuery] = React.useState('')
  const [sort, setSort] = React.useState<Sort>(null)
  const [visible, setVisible] = React.useState(['status', 'email', 'amount'])
  const [selected, setSelected] = React.useState<string[]>([])
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(5)

  const filtered = ordered(
    payments.filter((payment) => payment.email.toLowerCase().includes(query.toLowerCase())),
    sort,
  )
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)
  const shown = (column: string) => visible.includes(column)

  return (
    <div className="flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-2">
        <Input
          placeholder="Filter emails..."
          aria-label="Filter emails"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
          className="max-w-sm"
        />
        <DataTableViewOptions columns={columns} visible={visible} onVisibleChange={setVisible} />
      </div>
      <DataTable
        selectable
        multiple
        value={selected}
        onValueChange={setSelected}
        sort={sort}
        onSortChange={setSort}
      >
        <DataTableCaption className="sr-only">Payments</DataTableCaption>
        <DataTableHeader>
          <DataTableRow>
            <DataTableColumnHeader className="w-8">
              <DataTableSelectAllCheckbox />
            </DataTableColumnHeader>
            {shown('status') ? <DataTableColumnHeader>Status</DataTableColumnHeader> : null}
            {shown('email') ? (
              <DataTableColumnHeader column="email">
                <DataTableSortTrigger>Email</DataTableSortTrigger>
              </DataTableColumnHeader>
            ) : null}
            {shown('amount') ? (
              <DataTableColumnHeader column="amount" className="text-right">
                <DataTableSortTrigger className="-me-3 ms-auto">Amount</DataTableSortTrigger>
              </DataTableColumnHeader>
            ) : null}
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          {rows.map((payment) => (
            <DataTableRow key={payment.id} value={payment.id}>
              <DataTableCell>
                <DataTableRowCheckbox />
              </DataTableCell>
              {shown('status') ? (
                <DataTableCell className="capitalize">{payment.status}</DataTableCell>
              ) : null}
              {shown('email') ? <DataTableRowHeader>{payment.email}</DataTableRowHeader> : null}
              {shown('amount') ? (
                <DataTableCell className="text-right font-medium">
                  {currency.format(payment.amount)}
                </DataTableCell>
              ) : null}
            </DataTableRow>
          ))}
          <DataTableEmpty colSpan={visible.length + 1}>No results.</DataTableEmpty>
        </DataTableBody>
      </DataTable>
      <DataTablePagination
        itemCount={filtered.length}
        pageSize={pageSize}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
        pageSizeOptions={[5, 10]}
        value={page}
        onValueChange={setPage}
        selection={`${selected.length} of ${payments.length} row(s) selected.`}
      />
    </div>
  )
}
