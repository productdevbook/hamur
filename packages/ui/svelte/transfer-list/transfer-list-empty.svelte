<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListEmptyProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListEmptyClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListEmptyProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TransferListPrimitive.Empty
  bind:ref
  data-slot="transfer-list-empty"
  class={cn(transferListEmptyClassName, className)}
  {...restProps}
/>
