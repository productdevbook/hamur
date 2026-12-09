<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AngleSlider as AngleSliderPrimitive,
    type AngleSliderRootProps,
  } from '@hamur/ui-svelte/angle-slider'
  import { angleSliderClassName } from '../../styles/angle-slider.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AngleSliderRootProps & { class?: ClassValue } = $props()
</script>

<AngleSliderPrimitive.Root
  bind:ref
  data-slot="angle-slider"
  class={cn(angleSliderClassName, className)}
  {...restProps}
/>
