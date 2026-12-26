<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DataTableSort } from '@hamur/ui-vue/data-table'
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
} from '@hamur/ui/vue/data-table'
import { Input } from '@hamur/ui/vue/input'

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

const query = ref('')
const sort = ref<DataTableSort>(null)
const visible = ref(['status', 'email', 'amount'])
const selected = ref<string[]>([])
const page = ref(1)
const pageSize = ref(5)

const filtered = computed(() => {
  const matching = payments.filter((payment) =>
    payment.email.toLowerCase().includes(query.value.toLowerCase()),
  )
  const current = sort.value
  if (!current) {
    return matching
  }
  const key = current.column as 'status' | 'email' | 'amount'
  const order = current.direction === 'ascending' ? 1 : -1
  return [...matching].sort((a, b) =>
    key === 'amount' ? (a.amount - b.amount) * order : a[key].localeCompare(b[key]) * order,
  )
})

const rows = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
)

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
  <div class="flex w-full max-w-3xl flex-col gap-4">
    <div class="flex items-center gap-2">
      <Input
        placeholder="Filter emails..."
        aria-label="Filter emails"
        :value="query"
        class="max-w-sm"
        @input="filter"
      />
      <DataTableViewOptions
        :columns="columns"
        :visible="visible"
        @visible-change="(next: string[]) => (visible = next)"
      />
    </div>
    <DataTable
      selectable
      multiple
      :value="selected"
      :sort="sort"
      @value-change="(next: string[]) => (selected = next)"
      @sort-change="(next: DataTableSort) => (sort = next)"
    >
      <DataTableCaption class="sr-only">Payments</DataTableCaption>
      <DataTableHeader>
        <DataTableRow>
          <DataTableColumnHeader class="w-8"><DataTableSelectAllCheckbox /></DataTableColumnHeader>
          <DataTableColumnHeader v-if="visible.includes('status')">Status</DataTableColumnHeader>
          <DataTableColumnHeader v-if="visible.includes('email')" column="email">
            <DataTableSortTrigger>Email</DataTableSortTrigger>
          </DataTableColumnHeader>
          <DataTableColumnHeader
            v-if="visible.includes('amount')"
            column="amount"
            class="text-right"
          >
            <DataTableSortTrigger class="-me-3 ms-auto">Amount</DataTableSortTrigger>
          </DataTableColumnHeader>
        </DataTableRow>
      </DataTableHeader>
      <DataTableBody>
        <DataTableRow v-for="payment in rows" :key="payment.id" :value="payment.id">
          <DataTableCell><DataTableRowCheckbox /></DataTableCell>
          <DataTableCell v-if="visible.includes('status')" class="capitalize">{{
            payment.status
          }}</DataTableCell>
          <DataTableRowHeader v-if="visible.includes('email')">{{
            payment.email
          }}</DataTableRowHeader>
          <DataTableCell v-if="visible.includes('amount')" class="text-right font-medium">{{
            currency.format(payment.amount)
          }}</DataTableCell>
        </DataTableRow>
        <DataTableEmpty :colspan="visible.length + 1">No results.</DataTableEmpty>
      </DataTableBody>
    </DataTable>
    <DataTablePagination
      :item-count="filtered.length"
      :page-size="pageSize"
      :page-size-options="[5, 10]"
      :value="page"
      @value-change="(next: number) => (page = next)"
      @page-size-change="changePageSize"
    >
      <template #selection
        >{{ selected.length }} of {{ filtered.length }} row(s) selected.</template
      >
    </DataTablePagination>
  </div>
</template>
