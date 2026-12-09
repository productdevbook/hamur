<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Listbox as ListboxPrimitive,
    type ListboxItemIndicatorProps,
  } from '@hamur/ui-svelte/listbox'
  import {
    listboxItemIndicatorCheckClassName,
    listboxItemIndicatorClassName,
  } from '../../styles/listbox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ListboxItemIndicatorProps & {
    class?: ClassValue
  } = $props()
</script>

<ListboxPrimitive.ItemIndicator
  bind:ref
  data-slot="listbox-item-indicator"
  class={cn(listboxItemIndicatorClassName, className)}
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
      class={listboxItemIndicatorCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  {/if}
</ListboxPrimitive.ItemIndicator>
