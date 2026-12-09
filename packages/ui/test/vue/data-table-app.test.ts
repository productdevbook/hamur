import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { importedPackages, itemAppTypeErrors, writeItemApp } from './group3-app.ts'

// The emitted Vue `data-table` item (BN-325) with shadcn's payments example as the app's own
// component, type-checked with vue-tsc under the strict tsconfig of Vite's vue-ts template.
const example = `<script setup lang="ts">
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
} from '@/components/ui/data-table'
import { Input } from '@/components/ui/input'

type Payment = { id: string; amount: number; email: string }

const data: Payment[] = [{ id: 'm5gr84i9', amount: 316, email: 'ken99@example.com' }]

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => h(DataTableSelectAllCheckbox),
    cell: () => h(DataTableRowCheckbox),
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('email', {
    header: ({ column }) => h(DataTableColumnHeader, { column, title: 'Email' }),
  }),
  helper.accessor('amount', { header: 'Amount' }),
])

const table = useDataTable({ columns, data })

function filter(event: Event) {
  table.getColumn('email')?.setFilterValue((event.target as HTMLInputElement).value)
}
</script>

<template>
  <div>
    <Input :value="(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''" @input="filter" />
    <DataTableViewOptions :table="table" />
    <DataTable :table="table" row-header="email" aria-label="Payments" />
    <DataTablePagination :table="table" />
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
      'src/components/ui/data-table/DataTableColumnHeader.vue',
      'src/components/ui/data-table/DataTablePagination.vue',
      'src/components/ui/data-table/DataTableRowCheckbox.vue',
      'src/components/ui/data-table/DataTableSelectAllCheckbox.vue',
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
        'src/components/ui/input',
        'src/components/ui/select',
        'src/components/ui/table',
        'src/lib/utils.ts',
      ].toSorted(),
    )
  })

  it('pins TanStack Table and imports no other package than it, Pagination and Vue', () => {
    const item = buildRegistry({ entries: registry }).items.vue!['data-table']
    expect(item.dependencies).toEqual(['@hamur/ui-vue', '@tanstack/vue-table@9.3.1'])
    expect(importedPackages(item.files!.map((file) => file.content))).toEqual(
      new Set(['vue', '@hamur/ui-vue', '@tanstack/vue-table']),
    )
  })

  it("type-checks with shadcn's example under the strict tsconfig of Vite's vue-ts template", () => {
    expect(itemAppTypeErrors('data-table')).toEqual([])
  }, 120_000)
})
