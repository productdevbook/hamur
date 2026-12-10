<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderItemIndicatorProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderItemIndicatorClassName, cascaderItemIndicatorCheckClassName, cascaderItemIndicatorMixedClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CascaderItemIndicatorProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.ItemIndicator
  bind:ref
  data-slot="cascader-item-indicator"
  class={cn(cascaderItemIndicatorClassName, className)}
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
      class={cascaderItemIndicatorCheckClassName}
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
      class={cascaderItemIndicatorMixedClassName}
    >
      <path d="M5 12h14" />
    </svg>
  {/if}
</CascaderPrimitive.ItemIndicator>
