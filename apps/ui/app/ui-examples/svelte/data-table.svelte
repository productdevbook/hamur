<script lang="ts" module>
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
</script>

<script lang="ts">
  import { renderComponent, renderSnippet } from '@tanstack/svelte-table'
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    DataTable,
    DataTableColumnHeader,
    DataTablePagination,
    DataTableRowCheckbox,
    DataTableSelectAllCheckbox,
    DataTableViewOptions,
    createDataTableColumnHelper,
    useDataTable,
  } from '#lib/components/ui/data-table/index.js'
  import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '#lib/components/ui/dropdown-menu/index.js'
  import { Input } from '#lib/components/ui/input/index.js'

  const helper = createDataTableColumnHelper<Payment>()

  // The cells React writes as JSX are the snippets below the script.
  const columns = helper.columns([
    helper.display({
      id: 'select',
      header: () => renderComponent(DataTableSelectAllCheckbox, {}),
      cell: () => renderComponent(DataTableRowCheckbox, {}),
      enableSorting: false,
      enableHiding: false,
    }),
    helper.accessor('status', {
      header: 'Status',
      cell: ({ getValue }) => renderSnippet(text, { value: getValue(), class: 'capitalize' }),
    }),
    helper.accessor('email', {
      header: ({ column }) =>
        renderComponent(DataTableColumnHeader<Payment>, { column, title: 'Email' }),
      cell: ({ getValue }) => renderSnippet(text, { value: getValue(), class: 'lowercase' }),
    }),
    helper.accessor('amount', {
      header: () => renderSnippet(text, { value: 'Amount', class: 'text-right' }),
      cell: ({ getValue }) =>
        renderSnippet(text, {
          value: currency.format(getValue()),
          class: 'text-right font-medium',
        }),
    }),
    helper.display({
      id: 'actions',
      enableHiding: false,
      cell: ({ row }) => renderSnippet(actions, row.original),
    }),
  ])

  const table = useDataTable({ columns, data, getRowId: (row) => row.id })
</script>

{#snippet text({ value, class: className }: { value: string; class: string })}
  <div class={className}>{value}</div>
{/snippet}

{#snippet actions(payment: Payment)}
  <DropdownMenu>
    <DropdownMenuTrigger>
      {#snippet render(props)}
        <Button {...props} variant="ghost" class="h-8 w-8 p-0" />
      {/snippet}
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
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuGroup>
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuItem onclick={() => navigator.clipboard.writeText(payment.id)}>
          Copy payment ID
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem>View customer</DropdownMenuItem>
      <DropdownMenuItem>View payment details</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
{/snippet}

<div class="flex w-full max-w-3xl flex-col gap-4">
  <div class="flex items-center gap-2">
    <Input
      placeholder="Filter emails..."
      value={(table.getColumn('email')?.getFilterValue() as string | undefined) ?? ''}
      onValueChange={(value) => table.getColumn('email')?.setFilterValue(value)}
      class="max-w-sm"
    />
    <DataTableViewOptions {table} />
  </div>
  <DataTable {table} rowHeader="email" aria-label="Payments" />
  <DataTablePagination {table} />
</div>
