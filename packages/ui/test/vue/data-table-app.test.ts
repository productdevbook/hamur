import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { importedPackages, itemAppTypeErrors, writeItemApp } from './group3-app.ts'

// The emitted Vue `data-table` item with a payments example as the app's own component, type-checked with vue-tsc under the strict tsconfig of Vite's vue-ts template.
const example = `<script setup lang="ts">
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
} from '@/components/ui/data-table'

type Payment = { id: string; amount: number; email: string }

const data: Payment[] = [{ id: 'm5gr84i9', amount: 316, email: 'ken99@example.com' }]

const columns = [
  { value: 'email', label: 'Email' },
  { value: 'amount', label: 'Amount' },
]

const query = ref('')
const sort = ref<DataTableSort>(null)
const visible = ref(['email', 'amount'])
const selected = ref<string[]>([])
const page = ref(1)
const pageSize = ref(10)

const filtered = computed(() => data.filter((payment) => payment.email.includes(query.value)))
const rows = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
)
</script>

<template>
  <div>
    <input v-model="query" />
    <DataTableViewOptions
      :columns="columns"
      :visible="visible"
      @visible-change="(next: string[]) => (visible = next)"
    />
    <DataTable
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
          <DataTableColumnHeader column="email">
            <DataTableSortTrigger>Email</DataTableSortTrigger>
          </DataTableColumnHeader>
          <DataTableColumnHeader column="amount">
            <DataTableSortTrigger>Amount</DataTableSortTrigger>
          </DataTableColumnHeader>
        </DataTableRow>
      </DataTableHeader>
      <DataTableBody>
        <DataTableRow v-for="payment in rows" :key="payment.id" :value="payment.id">
          <DataTableCell><DataTableRowCheckbox /></DataTableCell>
          <DataTableRowHeader>{{ payment.email }}</DataTableRowHeader>
          <DataTableCell>{{ payment.amount }}</DataTableCell>
        </DataTableRow>
        <DataTableEmpty :colspan="3">No results.</DataTableEmpty>
      </DataTableBody>
    </DataTable>
    <DataTablePagination
      :item-count="filtered.length"
      :page-size="pageSize"
      :page-size-options="[10, 20]"
      :value="page"
      @value-change="(next: number) => (page = next)"
      @page-size-change="(size: number) => (pageSize = size)"
    >
      <template #selection>{{ selected.length }} selected</template>
    </DataTablePagination>
  </div>
</template>
`

describe('the emitted Vue data-table item in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeItemApp(registry, 'data-table', { 'src/Payments.vue': example })
  })

  it('places the item folder and its registry dependencies at shadcn-vue paths', () => {
    expect(written.filter((path) => path.includes('/data-table/')).toSorted()).toEqual([
      'src/components/ui/data-table/DataTable.vue',
      'src/components/ui/data-table/DataTableBody.vue',
      'src/components/ui/data-table/DataTableCaption.vue',
      'src/components/ui/data-table/DataTableCell.vue',
      'src/components/ui/data-table/DataTableColumnHeader.vue',
      'src/components/ui/data-table/DataTableEmpty.vue',
      'src/components/ui/data-table/DataTableFooter.vue',
      'src/components/ui/data-table/DataTableHeader.vue',
      'src/components/ui/data-table/DataTablePagination.vue',
      'src/components/ui/data-table/DataTableRow.vue',
      'src/components/ui/data-table/DataTableRowCheckbox.vue',
      'src/components/ui/data-table/DataTableRowHeader.vue',
      'src/components/ui/data-table/DataTableSelectAllCheckbox.vue',
      'src/components/ui/data-table/DataTableSortTrigger.vue',
      'src/components/ui/data-table/DataTableViewOptions.vue',
      'src/components/ui/data-table/index.ts',
    ])
    const folders = new Set(written.map((path) => path.split('/').slice(0, 4).join('/')))
    expect([...folders].toSorted()).toEqual(
      [
        'src/components/ui/button',
        'src/components/ui/checkbox',
        'src/components/ui/data-table',
        'src/components/ui/dropdown-menu',
        'src/components/ui/table',
        'src/lib/utils.ts',
      ].toSorted(),
    )
  })

  it('pins no package but the headless one and imports only it and Vue', () => {
    const item = buildRegistry({ entries: registry }).items.vue!['data-table']
    expect(item.dependencies).toEqual(['@hamur/ui-vue'])
    expect(importedPackages(item.files!.map((file) => file.content))).toEqual(
      new Set(['vue', '@hamur/ui-vue']),
    )
  })

  it("type-checks with the example under the strict tsconfig of Vite's vue-ts template", () => {
    expect(itemAppTypeErrors('data-table')).toEqual([])
  }, 120_000)
})
