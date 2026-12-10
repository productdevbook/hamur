import { Component, input } from '@angular/core'
import {
  flexRenderComponent,
  injectFlexRenderContext,
  type CellContext,
} from '@tanstack/angular-table'
import { Button } from '@hamur/ui/angular/button/button'
import {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  useDataTable,
  type DataTableFeatures,
} from '@hamur/ui/angular/data-table/data-table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@hamur/ui/angular/dropdown-menu/dropdown-menu'
import { Input } from '@hamur/ui/angular/input/input'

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

// React's JSX cells are components here: `flexRenderComponent` renders one, which reads its row or
// table with `injectFlexRenderContext()`.

@Component({
  selector: 'div[cellText]',
  template: `<div [class]="className()">{{ value() }}</div>`,
})
class CellText {
  readonly value = input.required<string>()
  readonly className = input('')
}

@Component({
  selector: 'div[rowActions]',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  ],
  template: `
    <ng-container uiDropdownMenu>
      <button uiDropdownMenuTrigger uiButton variant="ghost" class="h-8 w-8 p-0">
        <span class="sr-only">Open menu</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
          <circle cx="5" cy="12" r="1" />
        </svg>
      </button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent align="end">
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel>Actions</div>
            <div uiDropdownMenuItem (click)="copy()">Copy payment ID</div>
          </div>
          <div uiDropdownMenuSeparator></div>
          <div uiDropdownMenuItem>View customer</div>
          <div uiDropdownMenuItem>View payment details</div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class RowActions {
  protected readonly context =
    injectFlexRenderContext<CellContext<DataTableFeatures, Payment, unknown>>()

  protected copy() {
    void navigator.clipboard.writeText(this.context.row.original.id)
  }
}

const text = (value: string, className: string) =>
  flexRenderComponent(CellText, { inputs: { value, className } })

const helper = createDataTableColumnHelper<Payment>()

const columns = helper.columns([
  helper.display({
    id: 'select',
    header: () => flexRenderComponent(DataTableSelectAllCheckbox),
    cell: () => flexRenderComponent(DataTableRowCheckbox),
    enableSorting: false,
    enableHiding: false,
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => text(getValue(), 'capitalize'),
  }),
  helper.accessor('email', {
    header: ({ column }) =>
      flexRenderComponent(DataTableColumnHeader, { inputs: { column, title: 'Email' } }),
    cell: ({ getValue }) => text(getValue(), 'lowercase'),
  }),
  helper.accessor('amount', {
    header: () => text('Amount', 'text-right'),
    cell: ({ getValue }) => text(currency.format(getValue()), 'text-right font-medium'),
  }),
  helper.display({
    id: 'actions',
    enableHiding: false,
    cell: () => flexRenderComponent(RowActions),
  }),
])

@Component({
  selector: 'ui-data-table-demo',
  imports: [DataTable, DataTablePagination, DataTableViewOptions, Input],
  template: `
    <div class="flex w-full max-w-3xl flex-col gap-4">
      <div class="flex items-center gap-2">
        <input
          uiInput
          placeholder="Filter emails..."
          class="max-w-sm"
          [value]="$any(table.getColumn('email')?.getFilterValue()) ?? ''"
          (input)="table.getColumn('email')?.setFilterValue($any($event.target).value)"
        />
        <div uiDataTableViewOptions [table]="table"></div>
      </div>
      <div uiDataTable [table]="table" rowHeader="email" aria-label="Payments"></div>
      <div uiDataTablePagination [table]="table"></div>
    </div>
  `,
})
export default class Example {
  readonly table = useDataTable(() => ({ columns, data, getRowId: (row: Payment) => row.id }))
}
