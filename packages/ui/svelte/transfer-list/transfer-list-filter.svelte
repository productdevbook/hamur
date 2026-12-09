<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListFilterProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListFilterClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListFilterProps & { class?: ClassValue } = $props()
</script>

<TransferListPrimitive.Filter
  bind:ref
  data-slot="transfer-list-filter"
  class={cn(transferListFilterClassName, className)}
  {...restProps}
/>
