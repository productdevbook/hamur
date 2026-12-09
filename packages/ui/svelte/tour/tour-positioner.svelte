<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourPositionerProps } from '@hamur/ui-svelte/tour'
  import { tourPositionerClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourPositionerProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Positioner
  bind:ref
  data-slot="tour-positioner"
  class={cn(tourPositionerClassName, className)}
  {...restProps}
/>
