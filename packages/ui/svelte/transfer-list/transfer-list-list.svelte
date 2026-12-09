<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListListProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListListClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListListProps & { class?: ClassValue } = $props()
</script>

<TransferListPrimitive.List
  bind:ref
  data-slot="transfer-list-list"
  class={cn(transferListListClassName, className)}
  {...restProps}
/>
