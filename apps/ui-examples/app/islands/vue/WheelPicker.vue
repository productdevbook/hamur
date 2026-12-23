<script setup lang="ts">
import { computed, ref } from 'vue'
import { WheelPicker } from '@hamur/ui-vue/wheel-picker'
import { play } from './_play'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const YEARS = Array.from({ length: 12 }, (_, index) => 2024 + index)

const daysIn = (year: number, month: string) =>
  Array.from(
    { length: new Date(Date.UTC(year, MONTHS.indexOf(month) + 1, 0)).getUTCDate() },
    (_, index) => index + 1,
  )

const month = ref('January')
const day = ref(31)
const year = ref(2027)
const days = computed(() => daysIn(year.value, month.value))
</script>

<template>
  <div class="stack">
    <WheelPicker.Root class="wheel-picker" aria-label="Date" v-bind="play('Root')">
      <div class="wheel-picker-labels">
        <WheelPicker.ColumnLabel class="wheel-picker-label" v-bind="play('ColumnLabel')"
          >Month</WheelPicker.ColumnLabel
        >
        <WheelPicker.ColumnLabel class="wheel-picker-label" v-bind="play('ColumnLabel')"
          >Day</WheelPicker.ColumnLabel
        >
        <WheelPicker.ColumnLabel class="wheel-picker-label" v-bind="play('ColumnLabel')"
          >Year</WheelPicker.ColumnLabel
        >
      </div>
      <div class="wheel-picker-columns">
        <WheelPicker.Indicator class="wheel-picker-indicator" v-bind="play('Indicator')" />
        <WheelPicker.Column
          class="wheel-picker-column"
          render-before-hydration
          :items="MONTHS"
          :value="month"
          @value-change="(next: unknown) => (month = next as string)"
          v-bind="play('Column')"
          v-slot="{ item }"
        >
          <WheelPicker.Item :value="item" class="wheel-picker-item" v-bind="play('Item')">{{
            item
          }}</WheelPicker.Item>
        </WheelPicker.Column>
        <WheelPicker.Column
          class="wheel-picker-column"
          render-before-hydration
          :items="days"
          :value="day"
          @value-change="(next: unknown) => (day = next as number)"
          v-bind="play('Column')"
          v-slot="{ item }"
        >
          <WheelPicker.Item :value="item" class="wheel-picker-item" v-bind="play('Item')">{{
            item
          }}</WheelPicker.Item>
        </WheelPicker.Column>
        <WheelPicker.Column
          class="wheel-picker-column"
          render-before-hydration
          :items="YEARS"
          :value="year"
          @value-change="(next: unknown) => (year = next as number)"
          v-bind="play('Column')"
          v-slot="{ item }"
        >
          <WheelPicker.Item :value="item" class="wheel-picker-item" v-bind="play('Item')">{{
            item
          }}</WheelPicker.Item>
        </WheelPicker.Column>
      </div>
    </WheelPicker.Root>
    <p class="muted">Date: {{ month }} {{ day }}, {{ year }}</p>
  </div>
</template>
