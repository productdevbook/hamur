<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourSpotlightProps } from '@hamur/ui-svelte/tour'
  import { tourSpotlightClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourSpotlightProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Spotlight
  bind:ref
  data-slot="tour-spotlight"
  class={cn(tourSpotlightClassName, className)}
  {...restProps}
/>
