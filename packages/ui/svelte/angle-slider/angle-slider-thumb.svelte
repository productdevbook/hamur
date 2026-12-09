<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderThumbProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderThumbClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderThumbProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Thumb
  bind:ref
  data-slot="angle-slider-thumb"
  class={cn(angleSliderThumbClassName, className)}
  {...restProps}
/>
