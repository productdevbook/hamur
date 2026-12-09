<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourArrowProps } from '@hamur/ui-svelte/tour'
  import { tourArrowClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourArrowProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Arrow
  bind:ref
  data-slot="tour-arrow"
  class={cn(tourArrowClassName, className)}
  {...restProps}
/>
