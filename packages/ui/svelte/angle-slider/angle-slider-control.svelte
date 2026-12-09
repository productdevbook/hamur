<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderControlProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderControlClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderControlProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Control
  bind:ref
  data-slot="angle-slider-control"
  class={cn(angleSliderControlClassName, className)}
  {...restProps}
/>
