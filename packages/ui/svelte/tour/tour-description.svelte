<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourDescriptionProps } from '@hamur/ui-svelte/tour'
  import { tourDescriptionClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourDescriptionProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Description
  bind:ref
  data-slot="tour-description"
  class={cn(tourDescriptionClassName, className)}
  {...restProps}
/>
