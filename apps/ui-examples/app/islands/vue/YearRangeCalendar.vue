<script setup lang="ts">
import { ref } from 'vue'
import { YearRangeCalendar } from '@hamur/ui-vue/year-range-calendar'
import { play } from './_play'

const years = ref({ start: '2021', end: '2024' })
function onValueChange(next: { start: string; end: string } | null) {
  if (next) years.value = next
}
</script>

<template>
  <div class="stack">
    <YearRangeCalendar.Root
      class="calendar"
      aria-label="Model years"
      locale="en-US"
      today="2026-11-07"
      :default-value="{ start: '2021', end: '2024' }"
      @value-change="onValueChange"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <YearRangeCalendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')"
          >‹</YearRangeCalendar.PrevButton
        >
        <YearRangeCalendar.Heading class="calendar-heading" v-bind="play('Heading')" />
        <YearRangeCalendar.NextButton class="calendar-nav" v-bind="play('NextButton')"
          >›</YearRangeCalendar.NextButton
        >
      </div>
      <YearRangeCalendar.YearGrid class="calendar-grid" v-slot="{ rows }" v-bind="play('YearGrid')">
        <YearRangeCalendar.GridBody v-bind="play('GridBody')">
          <YearRangeCalendar.GridRow
            v-for="(row, index) in rows"
            :key="index"
            v-bind="play('GridRow')"
          >
            <YearRangeCalendar.Cell
              v-for="cell in row"
              :key="cell.year"
              :year="cell.year"
              class="calendar-cell calendar-period-cell"
              v-bind="play('Cell')"
            >
              <YearRangeCalendar.Year class="calendar-period" v-bind="play('Year')" />
            </YearRangeCalendar.Cell>
          </YearRangeCalendar.GridRow>
        </YearRangeCalendar.GridBody>
      </YearRangeCalendar.YearGrid>
    </YearRangeCalendar.Root>
    <p class="muted">Model years: {{ years.start }} to {{ years.end }}</p>
  </div>
</template>
