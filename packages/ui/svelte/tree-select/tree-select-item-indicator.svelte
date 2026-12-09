<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectItemIndicatorProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectItemIndicatorClassName, treeSelectItemIndicatorCheckClassName, treeSelectItemIndicatorMixedClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreeSelectItemIndicatorProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.ItemIndicator
  bind:ref
  data-slot="tree-select-item-indicator"
  class={cn(treeSelectItemIndicatorClassName, className)}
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
      class={treeSelectItemIndicatorCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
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
      class={treeSelectItemIndicatorMixedClassName}
    >
      <path d="M5 12h14" />
    </svg>
  {/if}
</TreeSelectPrimitive.ItemIndicator>
