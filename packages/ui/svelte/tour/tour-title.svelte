<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourTitleProps } from '@hamur/ui-svelte/tour'
  import { tourTitleClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourTitleProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Title
  bind:ref
  data-slot="tour-title"
  class={cn(tourTitleClassName, className)}
  {...restProps}
/>
