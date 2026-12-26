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
    children,
    'aria-label': ariaLabel,
    getAriaLabel,
    defaultValue,
    value,
    min = 0,
    max = 100,
    ...restProps
  }: SliderRootProps & { class?: ClassValue; getAriaLabel?: (index: number) => string } = $props()

  const current = $derived(value ?? defaultValue ?? [min, max])
  const values = $derived(Array.isArray(current) ? current : [current])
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
  {@render children?.()}
  <SliderPrimitive.Control class={sliderControlClassName}>
    <SliderPrimitive.Track data-slot="slider-track" class={sliderTrackClassName}>
      <SliderPrimitive.Indicator data-slot="slider-range" class={sliderRangeClassName} />
    </SliderPrimitive.Track>
    {#each values, index (index)}
      <SliderPrimitive.Thumb
        {index}
        data-slot="slider-thumb"
        aria-label={ariaLabel ?? undefined}
        {getAriaLabel}
        class={sliderThumbClassName}
      />
    {/each}
  </SliderPrimitive.Control>
</SliderPrimitive.Root>
