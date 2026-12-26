<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridRootProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridRootProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.Root
  bind:ref
  data-slot="availability-grid"
  class={cn(availabilityGridClassName, className)}
  {...restProps}
/>
