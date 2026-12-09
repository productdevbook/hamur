<script setup lang="ts">
import { h } from 'vue'
import { Button } from '@/components/ui/button'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'

interface Payment {
  id: string
  amount: number
  status: 'pending' | 'processing' | 'success' | 'failed'
  email: string
}

const data: Payment[] = [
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

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const ghost = h(Button, { variant: 'ghost', class: 'h-8 w-8 p-0' })

const dots = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    [5, 12, 19].map((cx) => h('circle', { cx, cy: 12, r: 1 })),
  )

// The row's menu, as React's `actions` cell.
const actions = (payment: Payment) =>
  h(DropdownMenu, null, () => [
    h(DropdownMenuTrigger, { render: ghost }, () => [
      h('span', { class: 'sr-only' }, 'Open menu'),
      dots(),
    ]),
    h(DropdownMenuContent, { align: 'end' }, () => [
      h(DropdownMenuGroup, null, () => [
        h(DropdownMenuLabel, null, () => 'Actions'),
        h(
          DropdownMenuItem,
          { onClick: () => navigator.clipboard.writeText(payment.id) },
          () => 'Copy payment ID',
        ),
      ]),
      h(DropdownMenuSeparator),
      h(DropdownMenuItem, null, () => 'View customer'),
      h(DropdownMenuItem, null, () => 'View payment details'),
    ]),
  ])

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => h(DataTableSelectAllCheckbox),
    cell: () => h(DataTableRowCheckbox),
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => h('div', { class: 'capitalize' }, getValue()),
  }),
  helper.accessor('email', {
    header: ({ column }) => h(DataTableColumnHeader, { column, title: 'Email' }),
    cell: ({ getValue }) => h('div', { class: 'lowercase' }, getValue()),
  }),
  helper.accessor('amount', {
    header: () => h('div', { class: 'text-right' }, 'Amount'),
    cell: ({ getValue }) =>
      h('div', { class: 'text-right font-medium' }, currency.format(getValue())),
  }),
  helper.display({
    id: 'actions',
    enableHiding: false,
    cell: ({ row }) => actions(row.original),
  }),
])

const table = useDataTable({ columns, data, getRowId: (row) => row.id })

function filter(event: Event) {
  table.getColumn('email')?.setFilterValue((event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="flex w-full max-w-3xl flex-col gap-4">
    <div class="flex items-center gap-2">
      <Input
        placeholder="Filter emails..."
        :value="(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''"
        class="max-w-sm"
        @input="filter"
      />
      <DataTableViewOptions :table="table" />
    </div>
    <DataTable :table="table" row-header="email" aria-label="Payments" />
    <DataTablePagination :table="table" />
  </div>
</template>
