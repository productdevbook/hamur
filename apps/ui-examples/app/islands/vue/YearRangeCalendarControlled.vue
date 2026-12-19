<script setup lang="ts">
import { ref } from 'vue'
import { YearRangeCalendar } from '@hamur/ui-vue/year-range-calendar'
import { play } from './_play'

const years = ref<{ start: string; end: string } | null>({ start: '2021', end: '2024' })
function onValueChange(next: { start: string; end: string } | null) {
  if (next) years.value = next
}
</script>

<template>
  <div class="stack">
    <div class="button-row">
      <button class="button" type="button" @click="years = { start: '2020', end: '2023' }">
        2020 to 2023
      </button>
      <button class="button" type="button" @click="years = { start: '2024', end: '2026' }">
        2024 to 2026
      </button>
      <button class="button" type="button" @click="years = null">Clear</button>
    </div>
    <YearRangeCalendar.Root
      class="calendar"
      aria-label="Model years"
      locale="en-US"
      today="2026-11-07"
      :value="years"
      @value-change="onValueChange"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <YearRangeCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</YearRangeCalendar.PrevButton
        >
        <YearRangeCalendar.Heading v-bind="play('Heading')" class="calendar-heading" />
        <YearRangeCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</YearRangeCalendar.NextButton
        >
      </div>
      <YearRangeCalendar.YearGrid v-bind="play('YearGrid')" class="calendar-grid" v-slot="{ rows }">
        <YearRangeCalendar.GridBody v-bind="play('GridBody')">
          <YearRangeCalendar.GridRow
            v-bind="play('GridRow')"
            v-for="(row, index) in rows"
            :key="index"
          >
            <YearRangeCalendar.Cell
              v-bind="play('Cell')"
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
            >
              <YearRangeCalendar.Year v-bind="play('Year')" class="calendar-period" />
            </YearRangeCalendar.Cell>
          </YearRangeCalendar.GridRow>
        </YearRangeCalendar.GridBody>
      </YearRangeCalendar.YearGrid>
    </YearRangeCalendar.Root>
    <p class="muted">Model years: {{ years ? `${years.start} to ${years.end}` : 'none' }}</p>
  </div>
</template>
