<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridGridHeaderProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridGridHeaderClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridGridHeaderProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.GridHeader
  bind:ref
  data-slot="availability-grid-grid-header"
  class={cn(availabilityGridGridHeaderClassName, className)}
  {...restProps}
/>
