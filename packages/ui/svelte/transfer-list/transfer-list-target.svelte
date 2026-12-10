<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TransferList as TransferListPrimitive,
    type TransferListTargetProps,
  } from '@hamur/ui-svelte/transfer-list'
  import { transferListTargetClassName } from '../../styles/transfer-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TransferListTargetProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TransferListPrimitive.Target
  bind:ref
  data-slot="transfer-list-target"
  class={cn(transferListTargetClassName, className)}
  {...restProps}
/>
