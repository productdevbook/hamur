<script lang="ts" generics="TData extends RowData">
  import {
    FlexRender,
    type RowData,
    type SortingState,
    type Table as TanStackTable,
  } from '@tanstack/svelte-table'
  import {
    DataTable as DataTablePrimitive,
    type DataTableRootProps,
    type DataTableSort,
  } from '@hamur/ui-svelte/data-table'
  import type { ClassValue } from 'svelte/elements'
  import {
    dataTableClassName,
    dataTableEmptyClassName,
    dataTableRowHeaderClassName,
  } from '../../styles/data-table.ts'
  import {
    tableBodyClassName,
    tableCellClassName,
    tableClassName,
    tableContainerClassName,
    tableHeadClassName,
    tableHeaderClassName,
    tableRowClassName,
  } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'
  import type { DataTableFeatures } from '.'

  // The table of a `useDataTable` instance on hamur's Data Table parts in table mode: its
  // header groups, the current page's rows, or "No results.". TanStack's sorting is the table's
  // `sort` and its row selection the table's value; `rowHeader` is the id of the column whose cells
  // name their rows, the first data column by default. Other props (`aria-label`) go to the table.
  let {
    ref = $bindable(null),
    table,
    rowHeader,
    class: className,
    ...restProps
  }: Omit<DataTableRootProps<string>, 'class' | 'ref'> & {
    ref?: HTMLElement | null
    table: TanStackTable<DataTableFeatures, TData>
    rowHeader?: string
    class?: ClassValue
  } = $props()

  const multiple = $derived(table.options.enableMultiRowSelection !== false)

  const sort: DataTableSort = $derived.by(() => {
    const first = table.atoms.sorting.get()[0]
    return first ? { column: first.id, direction: first.desc ? 'descending' : 'ascending' } : null
  })

  const value = $derived.by(() => {
    const selection = table.atoms.rowSelection.get()
    const selected = Object.keys(selection).filter((id) => selection[id])
    return multiple ? selected : (selected[0] ?? null)
  })

  const headerColumn = $derived(
    rowHeader ??
      table.getVisibleLeafColumns().find((column) => column.accessorFn !== undefined)?.id,
  )

  function onSortChange(next: DataTableSort) {
    const sorting: SortingState = next
      ? [{ id: next.column, desc: next.direction === 'descending' }]
      : []
    table.setSorting(sorting)
  }

  function onValueChange(next: string[] | string | null) {
    const ids = Array.isArray(next) ? next : next == null ? [] : [next]
    table.setRowSelection(Object.fromEntries(ids.map((id) => [id, true as const])))
  }
</script>

<div bind:this={ref} data-slot="data-table" class={cn(dataTableClassName, className)}>
  <div data-slot="table-container" class={tableContainerClassName}>
    <DataTablePrimitive.Root
      data-slot="table"
      class={tableClassName}
      {sort}
      {onSortChange}
      selectable={table.options.enableRowSelection !== false}
      {multiple}
      {value}
      {onValueChange}
      {...restProps}
    >
      <DataTablePrimitive.Header data-slot="table-header" class={tableHeaderClassName}>
        {#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
          <DataTablePrimitive.Row data-slot="table-row" class={tableRowClassName}>
            {#each headerGroup.headers as header (header.id)}
              <DataTablePrimitive.ColumnHeader
                column={header.column.id}
                colspan={header.colSpan}
                data-slot="table-head"
                class={tableHeadClassName}
              >
                {#if !header.isPlaceholder}<FlexRender {header} />{/if}
              </DataTablePrimitive.ColumnHeader>
            {/each}
          </DataTablePrimitive.Row>
        {/each}
      </DataTablePrimitive.Header>
      <DataTablePrimitive.Body data-slot="table-body" class={tableBodyClassName}>
        {#each table.getRowModel().rows as row (row.id)}
          <DataTablePrimitive.Row
            value={row.id}
            selectable={row.getCanSelect()}
            data-slot="table-row"
            data-state={row.getIsSelected() ? 'selected' : undefined}
            class={tableRowClassName}
          >
            {#each row.getVisibleCells() as cell (cell.id)}
              {#if cell.column.id === headerColumn}
                <DataTablePrimitive.RowHeader
                  data-slot="table-cell"
                  class={cn(tableCellClassName, dataTableRowHeaderClassName)}
                >
                  <FlexRender {cell} />
                </DataTablePrimitive.RowHeader>
              {:else}
                <DataTablePrimitive.Cell data-slot="table-cell" class={tableCellClassName}>
                  <FlexRender {cell} />
                </DataTablePrimitive.Cell>
              {/if}
            {/each}
          </DataTablePrimitive.Row>
        {/each}
        <DataTablePrimitive.Empty data-slot="table-row" class={tableRowClassName}>
          <DataTablePrimitive.Cell
            colspan={table.getVisibleLeafColumns().length}
            data-slot="table-cell"
            class={cn(tableCellClassName, dataTableEmptyClassName)}
          >
            No results.
          </DataTablePrimitive.Cell>
        </DataTablePrimitive.Empty>
      </DataTablePrimitive.Body>
    </DataTablePrimitive.Root>
  </div>
</div>
