import { createMemo, createSignal, For, Show } from 'solid-js'
import type { DataTableSort } from '@hamur/ui-solid/data-table'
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
} from '@hamur/ui/solid/data-table'
import { Input } from '@hamur/ui/solid/input'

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

export default function Example() {
  const [query, setQuery] = createSignal('')
  const [sort, setSort] = createSignal<DataTableSort>(null)
  const [visible, setVisible] = createSignal(['status', 'email', 'amount'])
  const [selected, setSelected] = createSignal<string[]>([])
  const [page, setPage] = createSignal(1)
  const [pageSize, setPageSize] = createSignal(5)

  const filtered = createMemo(() => {
    const matching = payments.filter((payment) =>
      payment.email.toLowerCase().includes(query().toLowerCase()),
    )
    const current = sort()
    if (!current) {
      return matching
    }
    const key = current.column as 'status' | 'email' | 'amount'
    const order = current.direction === 'ascending' ? 1 : -1
    return [...matching].sort((a, b) =>
      key === 'amount' ? (a.amount - b.amount) * order : a[key].localeCompare(b[key]) * order,
    )
  })
  const rows = createMemo(() => filtered().slice((page() - 1) * pageSize(), page() * pageSize()))
  const shown = (column: string) => visible().includes(column)

  return (
    <div class="flex w-full max-w-3xl flex-col gap-4">
      <div class="flex items-center gap-2">
        <Input
          placeholder="Filter emails..."
          aria-label="Filter emails"
          value={query()}
          onInput={(event) => {
            setQuery(event.currentTarget.value)
            setPage(1)
          }}
          class="max-w-sm"
        />
        <DataTableViewOptions columns={columns} visible={visible()} onVisibleChange={setVisible} />
      </div>
      <DataTable
        selectable
        multiple
        value={selected()}
        onValueChange={(next) => setSelected(next as string[])}
        sort={sort()}
        onSortChange={setSort}
      >
        <DataTableCaption class="sr-only">Payments</DataTableCaption>
        <DataTableHeader>
          <DataTableRow>
            <DataTableColumnHeader class="w-8">
              <DataTableSelectAllCheckbox />
            </DataTableColumnHeader>
            <Show when={shown('status')}>
              <DataTableColumnHeader>Status</DataTableColumnHeader>
            </Show>
            <Show when={shown('email')}>
              <DataTableColumnHeader column="email">
                <DataTableSortTrigger>Email</DataTableSortTrigger>
              </DataTableColumnHeader>
            </Show>
            <Show when={shown('amount')}>
              <DataTableColumnHeader column="amount" class="text-right">
                <DataTableSortTrigger class="-me-3 ms-auto">Amount</DataTableSortTrigger>
              </DataTableColumnHeader>
            </Show>
          </DataTableRow>
        </DataTableHeader>
        <DataTableBody>
          <For each={rows()}>
            {(payment) => (
              <DataTableRow value={payment.id}>
                <DataTableCell>
                  <DataTableRowCheckbox />
                </DataTableCell>
                <Show when={shown('status')}>
                  <DataTableCell class="capitalize">{payment.status}</DataTableCell>
                </Show>
                <Show when={shown('email')}>
                  <DataTableRowHeader>{payment.email}</DataTableRowHeader>
                </Show>
                <Show when={shown('amount')}>
                  <DataTableCell class="text-right font-medium">
                    {currency.format(payment.amount)}
                  </DataTableCell>
                </Show>
              </DataTableRow>
            )}
          </For>
          <DataTableEmpty colspan={visible().length + 1}>No results.</DataTableEmpty>
        </DataTableBody>
      </DataTable>
      <DataTablePagination
        itemCount={filtered().length}
        pageSize={pageSize()}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
        pageSizeOptions={[5, 10]}
        value={page()}
        onValueChange={setPage}
        selection={`${selected().length} of ${filtered().length} row(s) selected.`}
      />
    </div>
  )
}
