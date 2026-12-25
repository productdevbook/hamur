<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Slider as SliderPrimitive } from '@hamur/ui-vue/slider'
import {
  sliderClassName,
  sliderControlClassName,
  sliderRangeClassName,
  sliderThumbClassName,
  sliderTrackClassName,
} from '../../styles/slider.ts'
import { cn } from '../../styles/utils.ts'

// `value` and `defaultValue` are declared to count the thumbs and passed on; the rest (`min`,
// `max`, `v-model:value`'s listener) falls through to the Base UI root.
const props = defineProps<{
  class?: HTMLAttributes['class']
  ariaLabel?: string
  getAriaLabel?: (index: number) => string
  value?: number | readonly number[]
  defaultValue?: number | readonly number[]
}>()

const thumbs = () => [props.value ?? props.defaultValue ?? [0, 100]].flat().length
</script>

<template>
  <SliderPrimitive.Root
    :class="cn(sliderClassName, props.class)"
    data-slot="slider"
    :default-value="defaultValue"
    :value="value"
    thumb-alignment="edge"
  >
    <slot />
    <SliderPrimitive.Control :class="sliderControlClassName">
      <SliderPrimitive.Track data-slot="slider-track" :class="sliderTrackClassName">
        <SliderPrimitive.Indicator data-slot="slider-range" :class="sliderRangeClassName" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        v-for="index in thumbs()"
        :key="index"
        :aria-label="ariaLabel"
        :get-aria-label="getAriaLabel"
        data-slot="slider-thumb"
        :class="sliderThumbClassName"
      />
    </SliderPrimitive.Control>
  </SliderPrimitive.Root>
</template>
