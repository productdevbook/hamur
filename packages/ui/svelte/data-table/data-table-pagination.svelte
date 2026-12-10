<script lang="ts" generics="TData extends RowData">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { RowData, Table as TanStackTable } from '@tanstack/svelte-table'
  import { Pagination } from '@hamur/ui-svelte/pagination'
  import {
    dataTablePaginationButtonClassName,
    dataTablePaginationButtonsClassName,
    dataTablePaginationClassName,
    dataTablePaginationControlsClassName,
    dataTablePaginationEdgeButtonClassName,
    dataTablePaginationPageClassName,
    dataTablePaginationPageSizeClassName,
    dataTablePaginationPageSizeLabelClassName,
    dataTablePaginationPageSizeTriggerClassName,
    dataTablePaginationSelectionClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select'
  import type { DataTableFeatures } from '.'

  // The selected-row count, the page size, the page number and the page buttons.
  let {
    ref = $bindable(null),
    table,
    class: className,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    table: TanStackTable<DataTableFeatures, TData>
  } = $props()

  // shadcn's names of the page buttons, on the headless controls' `aria-label`.
  const labels = {
    first: 'Go to first page',
    previous: 'Go to previous page',
    next: 'Go to next page',
    last: 'Go to last page',
  }
</script>

{#snippet page(props: Record<string, any>)}
  <div {...props} class={dataTablePaginationPageClassName}>{@render props.children?.()}</div>
{/snippet}

{#snippet button(props: Record<string, any>)}
  <Button {...props} variant="outline" size="icon" class={dataTablePaginationButtonClassName} />
{/snippet}

{#snippet edgeButton(props: Record<string, any>)}
  <Button {...props} variant="outline" size="icon" class={dataTablePaginationEdgeButtonClassName} />
{/snippet}

<div
  bind:this={ref}
  data-slot="data-table-pagination"
  class={cn(dataTablePaginationClassName, className)}
  {...restProps}
>
  <div class={dataTablePaginationSelectionClassName}>
    {`${table.getFilteredSelectedRowModel().rows.length} of ${table.getFilteredRowModel().rows.length} row(s) selected.`}
  </div>
  <Pagination.Root
    value={table.atoms.pagination.get().pageIndex + 1}
    totalPages={table.getPageCount()}
    onValueChange={(value) => table.setPageIndex(value - 1)}
    {labels}
    class={dataTablePaginationControlsClassName}
  >
    <div class={dataTablePaginationPageSizeClassName}>
      <p class={dataTablePaginationPageSizeLabelClassName}>Rows per page</p>
      <Select
        value={table.atoms.pagination.get().pageSize}
        onValueChange={(value) => table.setPageSize(Number(value))}
      >
        <SelectTrigger
          size="sm"
          aria-label="Rows per page"
          class={dataTablePaginationPageSizeTriggerClassName}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent side="top">
          {#each [10, 20, 25, 30, 40, 50] as size (size)}
            <SelectItem value={size}>{size}</SelectItem>
          {/each}
        </SelectContent>
      </Select>
    </div>
    <Pagination.Value render={page} />
    <div class={dataTablePaginationButtonsClassName}>
      <Pagination.First render={edgeButton}>
        <span class="sr-only">Go to first page</span>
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
          <path d="m11 17-5-5 5-5" />
          <path d="m18 17-5-5 5-5" />
        </svg>
      </Pagination.First>
      <Pagination.Previous render={button}>
        <span class="sr-only">Go to previous page</span>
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
          <path d="m15 18-6-6 6-6" />
        </svg>
      </Pagination.Previous>
      <Pagination.Next render={button}>
        <span class="sr-only">Go to next page</span>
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
          <path d="m9 18 6-6-6-6" />
        </svg>
      </Pagination.Next>
      <Pagination.Last render={edgeButton}>
        <span class="sr-only">Go to last page</span>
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
          <path d="m6 17 5-5-5-5" />
          <path d="m13 17 5-5-5-5" />
        </svg>
      </Pagination.Last>
    </div>
  </Pagination.Root>
</div>
