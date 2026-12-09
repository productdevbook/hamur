<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListSourceProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListSourceClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListSourceProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TransferListPrimitive.Source
  bind:ref
  data-slot="transfer-list-source"
  class={cn(transferListSourceClassName, className)}
  {...restProps}
/>
