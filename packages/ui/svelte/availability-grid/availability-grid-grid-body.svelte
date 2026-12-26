<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridGridBodyProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridGridBodyClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridGridBodyProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.GridBody
  bind:ref
  data-slot="availability-grid-grid-body"
  class={cn(availabilityGridGridBodyClassName, className)}
  {...restProps}
/>
