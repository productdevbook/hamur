<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderIconProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderIconClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CascaderIconProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Icon
  bind:ref
  data-slot="cascader-icon"
  class={cn(cascaderIconClassName, className)}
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
</CascaderPrimitive.Icon>
