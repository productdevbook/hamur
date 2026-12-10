<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TreeSelect as TreeSelectPrimitive,
    type TreeSelectIconProps,
  } from '@hamur/ui-svelte/tree-select'
  import { treeSelectIconClassName } from '../../styles/tree-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreeSelectIconProps & {
    class?: ClassValue
  } = $props()
</script>

<TreeSelectPrimitive.Icon
  bind:ref
  data-slot="tree-select-icon"
  class={cn(treeSelectIconClassName, className)}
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
      <path d="m6 9 6 6 6-6" />
    </svg>
  {/if}
</TreeSelectPrimitive.Icon>
