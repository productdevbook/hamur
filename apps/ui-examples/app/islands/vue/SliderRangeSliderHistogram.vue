<script setup lang="ts">
import { ref } from 'vue'
import { NumberField } from '@hamur/ui-vue/number-field'
import { Slider } from '@hamur/ui-vue/slider'

const min = 0
const max = 500
// How many stays each equal slice of `min` to `max` has.
const bins = [3, 5, 8, 12, 17, 22, 26, 24, 21, 18, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 4]
const peak = Math.max(...bins)
const width = (max - min) / bins.length
// The price of each stay, spread over its slice.
const prices = bins.flatMap((size, index) =>
  Array.from({ length: size }, (_, stay) =>
    Math.floor(min + width * (index + (stay + 0.5) / size)),
  ),
)

const format: Intl.NumberFormatOptions = {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}
const money = new Intl.NumberFormat('en-US', format)
const price = (value: number) =>
  value === max ? `${money.format(value)} or more` : money.format(value)

function summarize([low, high]: readonly number[]) {
  const count = prices.filter((value) => value >= low && value <= high).length
  return `${count} stays from ${money.format(low)} to ${price(high)}`
}

const fields = ['Minimum', 'Maximum']
const range = ref([80, 260])
const status = ref('')

const move = (next: number | readonly number[]) => {
  range.value = [...(next as readonly number[])]
}
const commit = (next: number | readonly number[]) => {
  status.value = summarize(next as readonly number[])
}
const field = (index: number, value: number | null) => {
  const next = [...range.value]
  if (value === null) {
    return false
  }
  next[index] = value
  if (next[0] > next[1]) {
    return false
  }
  range.value = next
  return true
}
const commitField = (index: number, value: number | null) => {
  if (field(index, value)) {
    commit(range.value)
  }
}
const text = (_: string, value: number) => price(value)
</script>

<template>
  <div class="price-filter">
    <Slider.Root
      class="slider price-slider"
      :value="range"
      :min="min"
      :max="max"
      :large-step="50"
      locale="en-US"
      :format="format"
      @value-change="move"
      @value-committed="commit"
    >
      <div class="slider-head">
        <Slider.Label>Price per night</Slider.Label>
        <Slider.Value class="muted" />
      </div>
      <p class="muted price-summary">{{ summarize(range) }}</p>
      <div class="price-histogram" aria-hidden="true">
        <div
          v-for="layer in ['price-bars', 'price-bars price-bars-selected']"
          :key="layer"
          :class="layer"
        >
          <span
            v-for="(size, index) in bins"
            :key="index"
            class="price-bar"
            :style="{ height: `${(size / peak) * 100}%` }"
          />
        </div>
      </div>
      <Slider.Control class="slider-control">
        <Slider.Track class="slider-track">
          <Slider.Indicator class="slider-indicator" />
          <Slider.Thumb
            :index="0"
            aria-label="Minimum price"
            :get-aria-value-text="text"
            class="slider-thumb price-thumb"
          />
          <Slider.Thumb
            :index="1"
            aria-label="Maximum price"
            :get-aria-value-text="text"
            class="slider-thumb price-thumb"
          />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
    <div class="price-fields">
      <NumberField.Root
        v-for="(label, index) in fields"
        :key="label"
        class="price-field"
        :value="range[index]"
        :min="index === 0 ? min : range[0]"
        :max="index === 0 ? range[1] : max"
        locale="en-US"
        :format="format"
        @value-change="(value: number | null) => field(index, value)"
        @value-committed="(value: number | null) => commitField(index, value)"
      >
        <span>{{ label }}</span>
        <NumberField.Input class="input price-input" :aria-label="`${label} price`" />
      </NumberField.Root>
    </div>
    <p class="price-status" role="status">{{ status }}</p>
  </div>
</template>
