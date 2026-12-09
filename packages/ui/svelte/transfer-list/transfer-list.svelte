<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListRootProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TransferListPrimitive.Root
  bind:ref
  data-slot="transfer-list"
  class={cn(transferListClassName, className)}
  {...restProps}
/>
