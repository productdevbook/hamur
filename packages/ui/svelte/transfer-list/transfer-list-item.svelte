<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListItemProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListItemClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListItemProps & { class?: ClassValue } = $props()
</script>

<TransferListPrimitive.Item
  bind:ref
  data-slot="transfer-list-item"
  class={cn(transferListItemClassName, className)}
  {...restProps}
/>
