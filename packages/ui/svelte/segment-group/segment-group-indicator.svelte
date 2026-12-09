<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SegmentGroup as SegmentGroupPrimitive,
    type SegmentGroupIndicatorProps,
  } from '@hamur/ui-svelte/segment-group'
  import { segmentGroupIndicatorClassName } from '../../styles/segment-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SegmentGroupIndicatorProps & { class?: ClassValue } = $props()
</script>

<SegmentGroupPrimitive.Indicator
  bind:ref
  data-slot="segment-group-indicator"
  class={cn(segmentGroupIndicatorClassName, className)}
  {...restProps}
/>
