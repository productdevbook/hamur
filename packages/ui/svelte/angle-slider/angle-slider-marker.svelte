<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderMarkerProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderMarkerClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderMarkerProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Marker
  bind:ref
  data-slot="angle-slider-marker"
  class={cn(angleSliderMarkerClassName, className)}
  {...restProps}
/>
