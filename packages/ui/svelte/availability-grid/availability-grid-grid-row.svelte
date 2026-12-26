<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridGridRowProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridGridRowClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridGridRowProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.GridRow
  bind:ref
  data-slot="availability-grid-grid-row"
  class={cn(availabilityGridGridRowClassName, className)}
  {...restProps}
/>
