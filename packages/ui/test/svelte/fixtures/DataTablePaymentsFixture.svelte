<script lang="ts">
  // The payments of the item's tests: the app sorts, filters and pages its own rows and holds the
  // selection and the visible columns (data-table.test.ts).
  import type { DataTableSort } from '@hamur/ui-svelte/data-table'
  import {
    DataTable,
    DataTableBody,
    DataTableCaption,
    DataTableCell,
    DataTableColumnHeader,
    DataTableEmpty,
    DataTableFooter,
    DataTableHeader,
    DataTablePagination,
    DataTableRow,
    DataTableRowCheckbox,
    DataTableRowHeader,
    DataTableSelectAllCheckbox,
    DataTableSortTrigger,
    DataTableViewOptions,
  } from '../../../svelte/data-table'
  import { columns, payments, view } from '../../data-table-fixture.ts'

  let { pageSize: initialPageSize = 10 }: { pageSize?: number } = $props()

  let query = $state('')
  let sort = $state<DataTableSort>(null)
  let visible = $state(columns.map((column) => column.value))
  let selected = $state<string[]>([])
  let page = $state(1)
  let pageSize = $state(initialPageSize)

  const current = $derived(view(query, sort, page, pageSize))
</script>

<input
  data-slot="filter"
  value={query}
  oninput={(event) => {
    query = event.currentTarget.value
    page = 1
  }}
/>
<DataTableViewOptions {columns} {visible} onVisibleChange={(next) => (visible = next)} />
<DataTable
  aria-label="Payments"
  selectable
  multiple
  value={selected}
  {sort}
  onValueChange={(next) => (selected = next as string[])}
  onSortChange={(next) => (sort = next)}
>
  <DataTableCaption>Payments</DataTableCaption>
  <DataTableHeader>
    <DataTableRow>
      <DataTableColumnHeader><DataTableSelectAllCheckbox /></DataTableColumnHeader>
      {#if visible.includes('status')}<DataTableColumnHeader>Status</DataTableColumnHeader>{/if}
      {#if visible.includes('email')}
        <DataTableColumnHeader column="email">
          <DataTableSortTrigger>Email</DataTableSortTrigger>
        </DataTableColumnHeader>
      {/if}
      {#if visible.includes('amount')}
        <DataTableColumnHeader column="amount">
          <DataTableSortTrigger>Amount</DataTableSortTrigger>
        </DataTableColumnHeader>
      {/if}
    </DataTableRow>
  </DataTableHeader>
  <DataTableBody>
    {#each current.rows as payment (payment.id)}
      <DataTableRow value={payment.id}>
        <DataTableCell><DataTableRowCheckbox /></DataTableCell>
        {#if visible.includes('status')}<DataTableCell>{payment.status}</DataTableCell>{/if}
        {#if visible.includes('email')}<DataTableRowHeader>{payment.email}</DataTableRowHeader>{/if}
        {#if visible.includes('amount')}<DataTableCell>{payment.amount}</DataTableCell>{/if}
      </DataTableRow>
    {/each}
    <DataTableEmpty colspan={visible.length + 1}>No results.</DataTableEmpty>
  </DataTableBody>
  <DataTableFooter>
    <DataTableRow>
      <DataTableCell colspan={visible.length + 1}>Total {payments.length}</DataTableCell>
    </DataTableRow>
  </DataTableFooter>
</DataTable>
<DataTablePagination
  itemCount={current.filtered.length}
  {pageSize}
  pageSizeOptions={[2, 10]}
  value={page}
  onValueChange={(next) => (page = next)}
  onPageSizeChange={(size) => {
    pageSize = size
    page = 1
  }}
>
  {#snippet selection()}{selected.length} of {current.filtered.length} row(s) selected.{/snippet}
</DataTablePagination>
