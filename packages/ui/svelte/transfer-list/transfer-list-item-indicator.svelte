<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListItemIndicatorProps,
  } from '@hamur/ui-svelte/transfer-list'
  import {
    transferListItemIndicatorCheckClassName,
    transferListItemIndicatorClassName,
  } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TransferListItemIndicatorProps & { class?: ClassValue } = $props()
</script>

<TransferListPrimitive.ItemIndicator
  bind:ref
  data-slot="transfer-list-item-indicator"
  class={cn(transferListItemIndicatorClassName, className)}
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
      class={transferListItemIndicatorCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  {/if}
</TransferListPrimitive.ItemIndicator>
