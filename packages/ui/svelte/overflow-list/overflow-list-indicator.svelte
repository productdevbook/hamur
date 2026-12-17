<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    OverflowList as OverflowListPrimitive,
    type OverflowListIndicatorProps,
  } from '@hamur/ui-svelte/overflow-list'
  import { overflowListIndicatorClassName } from '../../styles/overflow-list.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: OverflowListIndicatorProps & { class?: ClassValue } = $props()
</script>

<OverflowListPrimitive.Indicator
  bind:ref
  data-slot="overflow-list-indicator"
  class={cn(overflowListIndicatorClassName, className)}
  {...restProps}
/>
