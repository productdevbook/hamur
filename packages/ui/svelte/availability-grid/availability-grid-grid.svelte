<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridGridProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridGridClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridGridProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.Grid
  bind:ref
  data-slot="availability-grid-grid"
  class={cn(availabilityGridGridClassName, className)}
  {...restProps}
/>
