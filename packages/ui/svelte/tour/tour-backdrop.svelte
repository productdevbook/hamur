<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourBackdropProps } from '@hamur/ui-svelte/tour'
  import { tourBackdropClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourBackdropProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Backdrop
  bind:ref
  data-slot="tour-backdrop"
  class={cn(tourBackdropClassName, className)}
  {...restProps}
/>
