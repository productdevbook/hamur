<script setup lang="ts">
// shadcn's data-table example ("payments") over the item's parts (data-table.test.ts).
import { h } from 'vue'
import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
} from '../../../vue/data-table'
import { Input } from '../../../vue/input'
import { payments, type Payment } from './data-table-payments.ts'

const props = withDefaults(defineProps<{ pageSize?: number }>(), { pageSize: 10 })

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => h(DataTableSelectAllCheckbox),
    cell: () => h(DataTableRowCheckbox),
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('email', {
    header: ({ column }) => h(DataTableColumnHeader, { column, title: 'Email' }),
  }),
  helper.accessor('amount', {
    header: ({ column }) => h(DataTableColumnHeader, { column, title: 'Amount' }),
  }),
])

const table = useDataTable({
  columns,
  data: payments,
  getRowId: (row) => row.id,
  initialState: { pagination: { pageIndex: 0, pageSize: props.pageSize } },
})

function filter(event: Event) {
  table.getColumn('email')?.setFilterValue((event.target as HTMLInputElement).value)
}
</script>

<template>
  <div>
    <Input
      placeholder="Filter emails..."
      :value="(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''"
      @input="filter"
    />
    <DataTableViewOptions :table="table" />
    <DataTable :table="table" row-header="email" aria-label="Payments" />
    <DataTablePagination :table="table" />
  </div>
</template>
