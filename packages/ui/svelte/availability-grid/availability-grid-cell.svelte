<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridCellProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridCellClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridCellProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.Cell
  bind:ref
  data-slot="availability-grid-cell"
  class={cn(availabilityGridCellClassName, className)}
  {...restProps}
/>
