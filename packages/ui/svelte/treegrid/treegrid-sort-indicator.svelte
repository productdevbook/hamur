<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridSortIndicatorProps } from '@hamur/ui-svelte/treegrid'
  import { treegridSortAscendingClassName, treegridSortDescendingClassName, treegridSortIndicatorClassName, treegridSortUnsortedClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreegridSortIndicatorProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.SortIndicator
  bind:ref
  data-slot="treegrid-sort-indicator"
  class={cn(treegridSortIndicatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={treegridSortUnsortedClassName}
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
      class={treegridSortAscendingClassName}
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
      class={treegridSortDescendingClassName}
    >
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  {/if}
</TreegridPrimitive.SortIndicator>
