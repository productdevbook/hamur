<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import { Pagination, type PaginationRootProps } from '@hamur/ui-svelte/pagination'
  import {
    dataTablePaginationButtonClassName,
    dataTablePaginationButtonsClassName,
    dataTablePaginationClassName,
    dataTablePaginationControlsClassName,
    dataTablePaginationEdgeButtonClassName,
    dataTablePaginationPageClassName,
    dataTablePaginationPageSizeClassName,
    dataTablePaginationPageSizeLabelClassName,
    dataTablePaginationPageSizeSelectClassName,
    dataTablePaginationSelectionClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // The page buttons, the page number and, with `pageSizeOptions`, the page size, on the headless
  // Pagination: its props are the Root's. `selection` is the text before the controls, such as
  // "2 of 12 row(s) selected."
  let {
    ref = $bindable(null),
    class: className,
    labels,
    selection,
    pageSizeOptions,
    ...restProps
  }: PaginationRootProps & {
    ref?: HTMLElement | null
    class?: ClassValue
    selection?: Snippet
    pageSizeOptions?: readonly number[]
  } = $props()

  // shadcn's names of the page buttons, on the headless controls' `aria-label`.
  const defaultLabels = {
    first: 'Go to first page',
    previous: 'Go to previous page',
    next: 'Go to next page',
    last: 'Go to last page',
  }
</script>

{#snippet button(props: Record<string, any>)}
  <Button {...props} variant="outline" size="icon" class={dataTablePaginationButtonClassName} />
{/snippet}

{#snippet edgeButton(props: Record<string, any>)}
  <Button {...props} variant="outline" size="icon" class={dataTablePaginationEdgeButtonClassName} />
{/snippet}

<Pagination.Root
  bind:ref
  data-slot="data-table-pagination"
  class={cn(dataTablePaginationClassName, className)}
  labels={{ ...defaultLabels, ...labels }}
  {...restProps}
>
  <div class={dataTablePaginationSelectionClassName}>{@render selection?.()}</div>
  <div class={dataTablePaginationControlsClassName}>
    {#if pageSizeOptions}
      <label class={dataTablePaginationPageSizeClassName}>
        <span class={dataTablePaginationPageSizeLabelClassName}>Rows per page</span>
        <Pagination.PageSize
          options={pageSizeOptions}
          class={dataTablePaginationPageSizeSelectClassName}
        />
      </label>
    {/if}
    <Pagination.Value class={dataTablePaginationPageClassName} />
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
  </div>
</Pagination.Root>
