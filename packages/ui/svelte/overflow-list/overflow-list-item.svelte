<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OverflowList as OverflowListPrimitive,
    type OverflowListItemProps,
  } from '@hamur/ui-svelte/overflow-list'
  import { overflowListItemClassName } from '../../styles/overflow-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: OverflowListItemProps & { class?: ClassValue } = $props()
</script>

<OverflowListPrimitive.Item
  bind:ref
  data-slot="overflow-list-item"
  class={cn(overflowListItemClassName, className)}
  {...restProps}
/>
