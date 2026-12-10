<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListLabelProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListLabelClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListLabelProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TransferListPrimitive.Label
  bind:ref
  data-slot="transfer-list-label"
  class={cn(transferListLabelClassName, className)}
  {...restProps}
/>
