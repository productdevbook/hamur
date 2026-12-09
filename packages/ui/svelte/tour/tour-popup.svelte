<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Tour as TourPrimitive, type TourPopupProps } from '@hamur/ui-svelte/tour'
  import { tourPopupClassName } from '../../styles/tour.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TourPopupProps & { class?: ClassValue } = $props()
</script>

<TourPrimitive.Popup
  bind:ref
  data-slot="tour-popup"
  class={cn(tourPopupClassName, className)}
  {...restProps}
/>
