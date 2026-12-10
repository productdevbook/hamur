<script lang="ts" module>
  import { renderComponent } from '@tanstack/svelte-table'
  import {
    DataTableColumnHeader,
    DataTableRowCheckbox,
    DataTableSelectAllCheckbox,
    createDataTableColumnHelper,
  } from '../../../svelte/data-table'

  // shadcn's data-table example ("payments"), over the item's parts.
  export interface Payment {
    id: string
    amount: number
    status: 'pending' | 'processing' | 'success' | 'failed'
    email: string
  }

  export const data: Payment[] = [
    { id: 'm5gr84i9', amount: 316, status: 'success', email: 'ken99@example.com' },
    { id: '3u1reuv4', amount: 242, status: 'success', email: 'Abe45@example.com' },
    { id: 'derv1ws0', amount: 837, status: 'processing', email: 'Monserrat44@example.com' },
    { id: '5kma53ae', amount: 874, status: 'success', email: 'Silas22@example.com' },
    { id: 'bhqecj4p', amount: 721, status: 'failed', email: 'carmella@example.com' },
  ]

  const helper = createDataTableColumnHelper<Payment>()

  const columns = helper.columns([
    helper.display({
      id: 'select',
      header: () => renderComponent(DataTableSelectAllCheckbox, {}),
      cell: () => renderComponent(DataTableRowCheckbox, {}),
      enableSorting: false,
      enableHiding: false,
    }),
    helper.accessor('status', { header: 'Status' }),
    helper.accessor('email', {
      header: ({ column }) => renderComponent(DataTableColumnHeader<Payment>, { column, title: 'Email' }),
    }),
    helper.accessor('amount', {
      header: ({ column }) => renderComponent(DataTableColumnHeader<Payment>, { column, title: 'Amount' }),
    }),
  ])
</script>

<script lang="ts">
  import { DataTable, DataTablePagination, DataTableViewOptions, useDataTable } from '../../../svelte/data-table'
  import { Input } from '../../../svelte/input'

  let { pageSize = 10 }: { pageSize?: number } = $props()

  const table = useDataTable({
    columns,
    data,
    getRowId: (row) => row.id,
    // svelte-ignore state_referenced_locally
    initialState: { pagination: { pageIndex: 0, pageSize } },
  })
</script>

<div>
  <Input
    placeholder="Filter emails..."
    value={(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''}
    onValueChange={(value) => table.getColumn('email')?.setFilterValue(value)}
  />
  <DataTableViewOptions {table} />
  <DataTable {table} rowHeader="email" aria-label="Payments" />
  <DataTablePagination {table} />
</div>
