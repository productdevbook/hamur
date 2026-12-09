<script lang="ts" module>
  import {
    sliderClassName,
    sliderControlClassName,
    sliderRangeClassName,
    sliderThumbClassName,
    sliderTrackClassName,
  } from '../../styles/slider.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Slider as SliderPrimitive, type SliderRootProps } from '@hamur/ui-svelte/slider'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    defaultValue,
    value,
    min = 0,
    max = 100,
    ...restProps
  }: SliderRootProps & { class?: ClassValue } = $props()

  // One thumb per value: a range takes two, a single number one.
  const values = $derived(
    Array.isArray(value) ? value : Array.isArray(defaultValue) ? defaultValue : [min, max],
  )
</script>

<SliderPrimitive.Root
  bind:ref
  class={cn(sliderClassName, className)}
  data-slot="slider"
  {defaultValue}
  {value}
  {min}
  {max}
  thumbAlignment="edge"
  {...restProps}
>
  <SliderPrimitive.Control class={sliderControlClassName}>
    <SliderPrimitive.Track data-slot="slider-track" class={sliderTrackClassName}>
      <SliderPrimitive.Indicator data-slot="slider-range" class={sliderRangeClassName} />
    </SliderPrimitive.Track>
    {#each values, index (index)}
      <SliderPrimitive.Thumb data-slot="slider-thumb" class={sliderThumbClassName} />
    {/each}
  </SliderPrimitive.Control>
</SliderPrimitive.Root>
