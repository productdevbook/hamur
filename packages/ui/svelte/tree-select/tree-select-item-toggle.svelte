<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectItemToggleProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectItemToggleClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreeSelectItemToggleProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.ItemToggle
  bind:ref
  data-slot="tree-select-item-toggle"
  class={cn(treeSelectItemToggleClassName, className)}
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
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  {/if}
</TreeSelectPrimitive.ItemToggle>
