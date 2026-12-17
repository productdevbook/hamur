<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OverflowList as OverflowListPrimitive,
    type OverflowListRootProps,
  } from '@hamur/ui-svelte/overflow-list'
  import { overflowListClassName } from '../../styles/overflow-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: OverflowListRootProps & { class?: ClassValue } = $props()
</script>

<OverflowListPrimitive.Root
  bind:ref
  data-slot="overflow-list"
  class={cn(overflowListClassName, className)}
  {...restProps}
/>
