<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderIndicatorProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderIndicatorClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderIndicatorProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Indicator
  bind:ref
  data-slot="angle-slider-indicator"
  class={cn(angleSliderIndicatorClassName, className)}
  {...restProps}
/>
