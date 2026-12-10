<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderLabelProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderLabelClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderLabelProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Label
  bind:ref
  data-slot="angle-slider-label"
  class={cn(angleSliderLabelClassName, className)}
  {...restProps}
/>
