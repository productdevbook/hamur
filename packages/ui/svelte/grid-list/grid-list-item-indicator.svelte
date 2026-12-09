<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    GridList as GridListPrimitive,
    type GridListItemIndicatorProps,
  } from '@hamur/ui-svelte/grid-list'
  import {
    gridListItemIndicatorCheckClassName,
    gridListItemIndicatorClassName,
  } from '../../styles/grid-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: GridListItemIndicatorProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<GridListPrimitive.ItemIndicator
  bind:ref
  data-slot="grid-list-item-indicator"
  class={cn(gridListItemIndicatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <!-- lucide's icon, inline and hidden from assistive technology (10 · As built, BN-309). -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={gridListItemIndicatorCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  {/if}
</GridListPrimitive.ItemIndicator>
