<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridActiveCellProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridActiveCellClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridActiveCellProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.ActiveCell
  bind:ref
  data-slot="availability-grid-active-cell"
  class={cn(availabilityGridActiveCellClassName, className)}
  {...restProps}
/>
