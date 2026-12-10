<script lang="ts" generics="TData extends RowData">
  import type { RowData, Table as TanStackTable } from '@tanstack/svelte-table'
  import {
    dataTableViewOptionsContentClassName,
    dataTableViewOptionsItemClassName,
    dataTableViewOptionsTriggerClassName,
  } from '../../styles/data-table.ts'
  import { Button } from '../button'
  import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '../dropdown-menu'
  import type { DataTableFeatures } from '.'

  // A menu that shows or hides each data column that can hide.
  let { table }: { table: TanStackTable<DataTableFeatures, TData> } = $props()
</script>

<DropdownMenu>
  <DropdownMenuTrigger>
    {#snippet render(props)}
      <Button {...props} variant="outline" size="sm" class={dataTableViewOptionsTriggerClassName} />
    {/snippet}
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
      <path d="M14 17H5" />
      <path d="M19 7h-9" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </svg>
    View
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end" class={dataTableViewOptionsContentClassName}>
    <DropdownMenuGroup>
      <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
      <DropdownMenuSeparator />
      {#each table
        .getAllColumns()
        .filter((column) => column.accessorFn !== undefined && column.getCanHide()) as column (column.id)}
        <DropdownMenuCheckboxItem
          class={dataTableViewOptionsItemClassName}
          checked={column.getIsVisible()}
          onCheckedChange={(checked) => column.toggleVisibility(checked)}
        >
          {column.id}
        </DropdownMenuCheckboxItem>
      {/each}
    </DropdownMenuGroup>
  </DropdownMenuContent>
</DropdownMenu>
