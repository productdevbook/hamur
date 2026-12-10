<script setup lang="ts">
// One column that cannot sort, its header a DataTableColumnHeader (data-table.test.ts).
import { h } from 'vue'
import {
  DataTable,
  DataTableColumnHeader,
  createDataTableColumnHelper,
  useDataTable,
} from '../../../vue/data-table'
import { payments, type Payment } from './data-table-payments.ts'

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.accessor('email', {
    enableSorting: false,
    header: ({ column }) => h(DataTableColumnHeader, { column, title: 'Email' }),
  }),
])

const table = useDataTable({ columns, data: payments, enableRowSelection: false })
</script>

<template>
  <DataTable :table="table" aria-label="Payments" />
</template>
