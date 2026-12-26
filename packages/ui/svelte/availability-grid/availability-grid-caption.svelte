<script lang="ts">
  import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-svelte/availability-grid'
  import type { AvailabilityGridCaptionProps } from '@hamur/ui-svelte/availability-grid'
  import { availabilityGridCaptionClassName } from '../../styles/availability-grid.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: AvailabilityGridCaptionProps & {
    class?: ClassValue
  } = $props()
</script>

<AvailabilityGridPrimitive.Caption
  bind:ref
  data-slot="availability-grid-caption"
  class={cn(availabilityGridCaptionClassName, className)}
  {...restProps}
/>
