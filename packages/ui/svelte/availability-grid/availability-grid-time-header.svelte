<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridTimeHeaderProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridTimeHeaderClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridTimeHeaderProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.TimeHeader
  bind:ref
  data-slot="availability-grid-time-header"
  class={cn(availabilityGridTimeHeaderClassName, className)}
  {...restProps}
/>
