<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderItemIconProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderItemIconClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CascaderItemIconProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.ItemIcon
  bind:ref
  data-slot="cascader-item-icon"
  class={cn(cascaderItemIconClassName, className)}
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
</CascaderPrimitive.ItemIcon>
