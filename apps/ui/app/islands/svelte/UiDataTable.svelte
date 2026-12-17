<script lang="ts">
  import type { DataTableSort } from '@hamur/ui-svelte/data-table'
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
  } from '@hamur/ui/svelte/data-table'
  import { Input } from '@hamur/ui/svelte/input'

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

  let query = $state('')
  let sort = $state<DataTableSort>(null)
  let visible = $state(['status', 'email', 'amount'])
  let selected = $state<string[]>([])
  let page = $state(1)
  let pageSize = $state(5)

  const filtered = $derived.by(() => {
    const matching = payments.filter((payment) =>
      payment.email.toLowerCase().includes(query.toLowerCase()),
    )
    if (!sort) {
      return matching
    }
    const key = sort.column as 'status' | 'email' | 'amount'
    const order = sort.direction === 'ascending' ? 1 : -1
    return matching.toSorted((a, b) =>
      key === 'amount' ? (a.amount - b.amount) * order : a[key].localeCompare(b[key]) * order,
    )
  })
  const rows = $derived(filtered.slice((page - 1) * pageSize, page * pageSize))
</script>

<div class="flex w-full max-w-3xl flex-col gap-4">
  <div class="flex items-center gap-2">
    <Input
      placeholder="Filter emails..."
      aria-label="Filter emails"
      value={query}
      class="max-w-sm"
      oninput={(event) => {
        query = event.currentTarget.value
        page = 1
      }}
    />
    <DataTableViewOptions {columns} {visible} onVisibleChange={(next) => (visible = next)} />
  </div>
  <DataTable
    selectable
    multiple
    value={selected}
    {sort}
    onValueChange={(next) => (selected = next as string[])}
    onSortChange={(next) => (sort = next)}
  >
    <DataTableCaption class="sr-only">Payments</DataTableCaption>
    <DataTableHeader>
      <DataTableRow>
        <DataTableColumnHeader class="w-8"><DataTableSelectAllCheckbox /></DataTableColumnHeader>
        {#if visible.includes('status')}<DataTableColumnHeader>Status</DataTableColumnHeader>{/if}
        {#if visible.includes('email')}
          <DataTableColumnHeader column="email">
            <DataTableSortTrigger>Email</DataTableSortTrigger>
          </DataTableColumnHeader>
        {/if}
        {#if visible.includes('amount')}
          <DataTableColumnHeader column="amount" class="text-right">
            <DataTableSortTrigger class="-me-3 ms-auto">Amount</DataTableSortTrigger>
          </DataTableColumnHeader>
        {/if}
      </DataTableRow>
    </DataTableHeader>
    <DataTableBody>
      {#each rows as payment (payment.id)}
        <DataTableRow value={payment.id}>
          <DataTableCell><DataTableRowCheckbox /></DataTableCell>
          {#if visible.includes('status')}
            <DataTableCell class="capitalize">{payment.status}</DataTableCell>
          {/if}
          {#if visible.includes('email')}
            <DataTableRowHeader>{payment.email}</DataTableRowHeader>
          {/if}
          {#if visible.includes('amount')}
            <DataTableCell class="text-right font-medium">
              {currency.format(payment.amount)}
            </DataTableCell>
          {/if}
        </DataTableRow>
      {/each}
      <DataTableEmpty colspan={visible.length + 1}>No results.</DataTableEmpty>
    </DataTableBody>
  </DataTable>
  <DataTablePagination
    itemCount={filtered.length}
    {pageSize}
    pageSizeOptions={[5, 10]}
    value={page}
    onValueChange={(next) => (page = next)}
    onPageSizeChange={(size) => {
      pageSize = size
      page = 1
    }}
  >
    {#snippet selection()}{selected.length} of {filtered.length} row(s) selected.{/snippet}
  </DataTablePagination>
</div>
