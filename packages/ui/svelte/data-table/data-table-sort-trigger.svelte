<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import {
    DataTable as DataTablePrimitive,
    type DataTableSortTriggerProps,
  } from '@hamur/ui-svelte/data-table'
  import {
    dataTableSortAscendingClassName,
    dataTableSortDescendingClassName,
    dataTableSortIndicatorClassName,
    dataTableSortTriggerClassName,
    dataTableSortUnsortedClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'
  import { Button } from '../button'

  // The button that sorts its column, with the arrow that shows the direction.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: DataTableSortTriggerProps & { ref?: HTMLButtonElement | null; class?: ClassValue
    children?: Snippet
  } = $props()
</script>

{#snippet button(props: Record<string, any>)}
  <Button {...props} variant="ghost" size="sm" class={cn(dataTableSortTriggerClassName, className)} />
{/snippet}

<DataTablePrimitive.SortTrigger
  bind:ref
  data-slot="data-table-sort-trigger"
  render={button}
  {...restProps}
>
  {@render children?.()}
  <DataTablePrimitive.SortIndicator
    data-slot="data-table-sort-indicator"
    class={dataTableSortIndicatorClassName}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={dataTableSortUnsortedClassName}
    >
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={dataTableSortAscendingClassName}
    >
      <path d="m5 12 7-7 7 7" />
      <path d="M12 19V5" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={dataTableSortDescendingClassName}
    >
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  </DataTablePrimitive.SortIndicator>
</DataTablePrimitive.SortTrigger>
