<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridLegendProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridLegendClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridLegendProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.Legend
  bind:ref
  data-slot="availability-grid-legend"
  class={cn(availabilityGridLegendClassName, className)}
  {...restProps}
/>
