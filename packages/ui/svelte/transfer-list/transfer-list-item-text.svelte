<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListItemTextProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListItemTextClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListItemTextProps & { class?: ClassValue } = $props()
</script>

<TransferListPrimitive.ItemText
  bind:ref
  data-slot="transfer-list-item-text"
  class={cn(transferListItemTextClassName, className)}
  {...restProps}
/>
