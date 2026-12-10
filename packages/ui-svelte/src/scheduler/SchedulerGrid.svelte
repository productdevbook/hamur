<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import SchedulerGridContent from './SchedulerGridContent.svelte'
  import { DELEGATED, useSchedulerGrid } from './schedulerParts.svelte'
  import type { SchedulerGridProps } from './types'

  /**
   * The grid of the view: a header, the all-day row and the time slots, or the weeks of a month.
   * `children` is a snippet that receives the grid's data. Renders a `<div>`.
   */
  let { ref = $bindable(null), children, ...rest }: SchedulerGridProps = $props()

  const hooked = useSchedulerGrid(() => ({}), () => rest)
  const part = usePart(
    'scheduler',
    'grid',
    hooked.slot,
    () => ({ ...hooked.rest(), children: content }),
    { ref: (node) => (ref = node as typeof ref), props: () => DELEGATED },
  )
</script>

{#snippet content()}<SchedulerGridContent {children} />{/snippet}<Part {part} tag="div" />
