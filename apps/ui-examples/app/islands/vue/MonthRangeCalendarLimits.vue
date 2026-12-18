<script setup lang="ts">
import { ref } from 'vue'
import { MonthRangeCalendar } from '@hamur/ui-vue/month-range-calendar'
import { play } from './_play'

function isClosed(month: string) {
  return month.endsWith('-12')
}

const lease = ref<{ start: string; end: string } | null>(null)
function onValueChange(next: { start: string; end: string } | null) {
  if (next) lease.value = next
}
</script>

<template>
  <div class="stack">
    <MonthRangeCalendar.Root
      class="calendar"
      aria-label="Lease"
      aria-describedby="month-range-calendar-limits-rule"
      locale="en-US"
      today="2026-11-07"
      min="2026-11"
      max="2027-10"
      :is-month-unavailable="isClosed"
      @value-change="onValueChange"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <MonthRangeCalendar.PrevButton v-bind="play('PrevButton')" class="calendar-nav"
          >‹</MonthRangeCalendar.PrevButton
        >
        <MonthRangeCalendar.Heading v-bind="play('Heading')" class="calendar-heading" />
        <MonthRangeCalendar.NextButton v-bind="play('NextButton')" class="calendar-nav"
          >›</MonthRangeCalendar.NextButton
        >
      </div>
      <MonthRangeCalendar.MonthGrid
        v-bind="play('MonthGrid')"
        class="calendar-grid"
        v-slot="{ rows }"
      >
        <MonthRangeCalendar.GridBody v-bind="play('GridBody')">
          <MonthRangeCalendar.GridRow
            v-bind="play('GridRow')"
            v-for="(row, index) in rows"
            :key="index"
          >
            <MonthRangeCalendar.Cell
              v-bind="play('Cell')"
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
            >
              <MonthRangeCalendar.Month v-bind="play('Month')" class="calendar-period" />
            </MonthRangeCalendar.Cell>
          </MonthRangeCalendar.GridRow>
        </MonthRangeCalendar.GridBody>
      </MonthRangeCalendar.MonthGrid>
    </MonthRangeCalendar.Root>
    <p id="month-range-calendar-limits-rule" class="muted">
      From November 2026 to October 2027. December is closed.
    </p>
    <p class="muted">Lease: {{ lease ? `${lease.start} to ${lease.end}` : 'none' }}</p>
  </div>
</template>
