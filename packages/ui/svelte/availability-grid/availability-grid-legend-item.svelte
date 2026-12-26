<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridLegendItemProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridLegendItemClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridLegendItemProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.LegendItem
  bind:ref
  data-slot="availability-grid-legend-item"
  class={cn(availabilityGridLegendItemClassName, className)}
  {...restProps}
/>
