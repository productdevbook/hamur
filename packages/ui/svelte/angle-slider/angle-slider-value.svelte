<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderValueProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderValueClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderValueProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['output'] | null } = $props()
</script>

<AngleSliderPrimitive.Value
  bind:ref
  data-slot="angle-slider-value"
  class={cn(angleSliderValueClassName, className)}
  {...restProps}
/>
