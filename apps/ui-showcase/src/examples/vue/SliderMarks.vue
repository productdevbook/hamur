<script setup lang="ts">
import { Slider } from '@hamur/ui-vue/slider'

const MIN = 0
const MAX = 100
const MARKS = [0, 25, 50, 75, 100]

function valueToPercent(value: number) {
  return ((value - MIN) / (MAX - MIN)) * 100
}
</script>

<template>
  <Slider.Root class="slider" :default-value="40" :min="MIN" :max="MAX">
    <Slider.Control class="slider-control">
      <Slider.Track class="slider-track">
        <Slider.Indicator class="slider-indicator" />
        <div
          v-for="mark in MARKS"
          :key="mark"
          aria-hidden="true"
          class="slider-mark"
          :style="{ left: `${valueToPercent(mark)}%` }"
        />
        <Slider.Thumb aria-label="Volume" class="slider-thumb" />
      </Slider.Track>
    </Slider.Control>
    <div class="slider-mark-labels" aria-hidden="true">
      <span
        v-for="mark in MARKS"
        :key="mark"
        class="slider-mark-label"
        :style="{ left: `${valueToPercent(mark)}%` }"
      >
        {{ mark }}
      </span>
    </div>
  </Slider.Root>
</template>
