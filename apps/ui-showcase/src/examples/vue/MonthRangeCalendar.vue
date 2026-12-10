<script setup lang="ts">
import { ref } from 'vue'
import { MonthRangeCalendar } from '@hamur/ui-vue/month-range-calendar'
import { play } from '../play'

const lease = ref({ start: '2026-03', end: '2026-06' })
function onValueChange(next: { start: string; end: string } | null) {
  if (next) lease.value = next
}
</script>

<template>
  <div class="stack">
    <MonthRangeCalendar.Root
      class="calendar"
      aria-label="Lease"
      locale="en-US"
      today="2026-11-07"
      :default-value="{ start: '2026-03', end: '2026-06' }"
      @value-change="onValueChange"
      v-bind="play('Root')"
    >
      <div class="calendar-header">
        <MonthRangeCalendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')"
          >‹</MonthRangeCalendar.PrevButton
        >
        <MonthRangeCalendar.Heading class="calendar-heading" v-bind="play('Heading')" />
        <MonthRangeCalendar.NextButton class="calendar-nav" v-bind="play('NextButton')"
          >›</MonthRangeCalendar.NextButton
        >
      </div>
      <MonthRangeCalendar.MonthGrid
        class="calendar-grid"
        v-slot="{ rows }"
        v-bind="play('MonthGrid')"
      >
        <MonthRangeCalendar.GridBody v-bind="play('GridBody')">
          <MonthRangeCalendar.GridRow
            v-for="(row, index) in rows"
            :key="index"
            v-bind="play('GridRow')"
          >
            <MonthRangeCalendar.Cell
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
              v-bind="play('Cell')"
            >
              <MonthRangeCalendar.Month class="calendar-period" v-bind="play('Month')" />
            </MonthRangeCalendar.Cell>
          </MonthRangeCalendar.GridRow>
        </MonthRangeCalendar.GridBody>
      </MonthRangeCalendar.MonthGrid>
    </MonthRangeCalendar.Root>
    <p class="muted">Lease: {{ lease.start }} to {{ lease.end }}</p>
  </div>
</template>
