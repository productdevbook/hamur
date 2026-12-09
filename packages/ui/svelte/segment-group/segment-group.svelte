<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SegmentGroup as SegmentGroupPrimitive,
    type SegmentGroupRootProps,
  } from '@hamur/ui-svelte/segment-group'
  import { segmentGroupClassName } from '../../styles/segment-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SegmentGroupRootProps & { class?: ClassValue } = $props()
</script>

<SegmentGroupPrimitive.Root
  bind:ref
  data-slot="segment-group"
  class={cn(segmentGroupClassName, className)}
  {...restProps}
/>
