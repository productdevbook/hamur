<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourProgressProps } from '@hamur/ui-svelte/tour'
  import { tourProgressClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourProgressProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Progress
  bind:ref
  data-slot="tour-progress"
  class={cn(tourProgressClassName, className)}
  {...restProps}
/>
