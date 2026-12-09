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
  value?: number | readonly number[]
  defaultValue?: number | readonly number[]
}>()

// One thumb per value: a range takes two, a single number one; no array value gives two (min and
// max), as in shadcn.
const thumbs = () =>
  Array.isArray(props.value)
    ? props.value.length
    : Array.isArray(props.defaultValue)
      ? props.defaultValue.length
      : 2
</script>

<template>
  <SliderPrimitive.Root
    :class="cn(sliderClassName, props.class)"
    data-slot="slider"
    :default-value="defaultValue"
    :value="value"
    thumb-alignment="edge"
  >
    <SliderPrimitive.Control :class="sliderControlClassName">
      <SliderPrimitive.Track data-slot="slider-track" :class="sliderTrackClassName">
        <SliderPrimitive.Indicator data-slot="slider-range" :class="sliderRangeClassName" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        v-for="index in thumbs()"
        :key="index"
        data-slot="slider-thumb"
        :class="sliderThumbClassName"
      />
    </SliderPrimitive.Control>
  </SliderPrimitive.Root>
</template>
