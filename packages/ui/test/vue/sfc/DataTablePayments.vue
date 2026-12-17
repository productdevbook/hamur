<script setup lang="ts">
// The payments of the item's tests: the app sorts, filters and pages its own rows and holds the
// selection and the visible columns (data-table.test.ts).
import { ref } from 'vue'
import type { DataTableSort } from '@hamur/ui-vue/data-table'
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
} from '../../../vue/data-table'
import { columns, payments, view } from '../../data-table-fixture.ts'

const props = withDefaults(defineProps<{ pageSize?: number }>(), { pageSize: 10 })

const query = ref('')
const sort = ref<DataTableSort>(null)
const visible = ref(columns.map((column) => column.value))
const selected = ref<string[]>([])
const page = ref(1)
const pageSize = ref(props.pageSize)

function filter(event: Event) {
  query.value = (event.target as HTMLInputElement).value
  page.value = 1
}

function changePageSize(size: number) {
  pageSize.value = size
  page.value = 1
}
</script>

<template>
  <div>
    <input data-slot="filter" :value="query" @input="filter" />
    <DataTableViewOptions
      :columns="columns"
      :visible="visible"
      @visible-change="(next: string[]) => (visible = next)"
    />
    <DataTable
      aria-label="Payments"
      selectable
      multiple
      :value="selected"
      :sort="sort"
      @value-change="(next: string[]) => (selected = next)"
      @sort-change="(next: DataTableSort) => (sort = next)"
    >
      <DataTableCaption>Payments</DataTableCaption>
      <DataTableHeader>
        <DataTableRow>
          <DataTableColumnHeader><DataTableSelectAllCheckbox /></DataTableColumnHeader>
          <DataTableColumnHeader v-if="visible.includes('status')">Status</DataTableColumnHeader>
          <DataTableColumnHeader v-if="visible.includes('email')" column="email">
            <DataTableSortTrigger>Email</DataTableSortTrigger>
          </DataTableColumnHeader>
          <DataTableColumnHeader v-if="visible.includes('amount')" column="amount">
            <DataTableSortTrigger>Amount</DataTableSortTrigger>
          </DataTableColumnHeader>
        </DataTableRow>
      </DataTableHeader>
      <DataTableBody>
        <DataTableRow
          v-for="payment in view(query, sort, page, pageSize).rows"
          :key="payment.id"
          :value="payment.id"
        >
          <DataTableCell><DataTableRowCheckbox /></DataTableCell>
          <DataTableCell v-if="visible.includes('status')">{{ payment.status }}</DataTableCell>
          <DataTableRowHeader v-if="visible.includes('email')">{{
            payment.email
          }}</DataTableRowHeader>
          <DataTableCell v-if="visible.includes('amount')">{{ payment.amount }}</DataTableCell>
        </DataTableRow>
        <DataTableEmpty :colspan="visible.length + 1">No results.</DataTableEmpty>
      </DataTableBody>
      <DataTableFooter>
        <DataTableRow>
          <DataTableCell :colspan="visible.length + 1">Total {{ payments.length }}</DataTableCell>
        </DataTableRow>
      </DataTableFooter>
    </DataTable>
    <DataTablePagination
      :item-count="view(query, sort, page, pageSize).filtered.length"
      :page-size="pageSize"
      :page-size-options="[2, 10]"
      :value="page"
      @value-change="(next: number) => (page = next)"
      @page-size-change="changePageSize"
    >
      <template #selection
        >{{ selected.length }} of {{ view(query, sort, page, pageSize).filtered.length }} row(s)
        selected.</template
      >
    </DataTablePagination>
  </div>
</template>
