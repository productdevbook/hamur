<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridDayHeaderProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridDayHeaderClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridDayHeaderProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.DayHeader
  bind:ref
  data-slot="availability-grid-day-header"
  class={cn(availabilityGridDayHeaderClassName, className)}
  {...restProps}
/>
