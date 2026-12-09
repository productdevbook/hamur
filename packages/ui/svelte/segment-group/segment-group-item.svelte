<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SegmentGroup as SegmentGroupPrimitive,
    type SegmentGroupItemProps,
  } from '@hamur/ui-svelte/segment-group'
  import { segmentGroupItemClassName } from '../../styles/segment-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SegmentGroupItemProps & { class?: ClassValue } = $props()
</script>

<SegmentGroupPrimitive.Item
  bind:ref
  data-slot="segment-group-item"
  class={cn(segmentGroupItemClassName, className)}
  {...restProps}
/>
