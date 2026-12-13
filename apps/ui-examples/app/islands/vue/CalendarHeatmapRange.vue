<script setup lang="ts">
import { CalendarHeatmap } from '@hamur/ui-vue/calendar-heatmap'
import { play } from './_play'

/** Kilometres run in the first half of 2026, the same on every render. */
function runs() {
  const data: Record<string, number> = {}
  const day = new Date('2026-01-01T00:00:00Z')
  let seed = 5
  while (day.getUTCMonth() < 6) {
    seed = (seed * 48271) % 2147483647
    if (seed % 10 < 6) data[day.toISOString().slice(0, 10)] = 2 + (seed % 15)
    day.setUTCDate(day.getUTCDate() + 1)
  }
  return data
}

const data = runs()
const distance = (value: number) => `${value} km`
const level = (value: number) => (value >= 12 ? 3 : value >= 7 ? 2 : 1)
const LEVELS = ['No run', 'Under 7 km', '7 to 11 km', '12 km or more']
</script>

<template>
  <CalendarHeatmap.Root
    class="heatmap heatmap-vertical"
    :data="data"
    start="2026-01-01"
    end="2026-06-30"
    today="2026-03-10"
    :first-day-of-week="1"
    orientation="vertical"
    :levels="4"
    :get-level="level"
    :get-aria-value-text="distance"
    :labels="{ grid: 'Runs, {range}' }"
    v-bind="play('Root')"
  >
    <CalendarHeatmap.Viewport class="heatmap-viewport" v-bind="play('Viewport')">
      <CalendarHeatmap.Grid class="heatmap-grid" v-slot="layout" v-bind="play('Grid')">
        <CalendarHeatmap.GridHeader v-bind="play('GridHeader')">
          <CalendarHeatmap.GridRow v-bind="play('GridRow')">
            <CalendarHeatmap.CornerCell class="heatmap-corner" v-bind="play('CornerCell')" />
            <CalendarHeatmap.WeekdayHeader
              v-for="weekday in layout.weekdays"
              :key="weekday.weekday"
              :weekday="weekday.weekday"
              class="heatmap-weekday"
              v-bind="play('WeekdayHeader')"
            />
          </CalendarHeatmap.GridRow>
        </CalendarHeatmap.GridHeader>
        <CalendarHeatmap.GridBody v-bind="play('GridBody')">
          <CalendarHeatmap.GridRow v-for="row in layout.rows" :key="row.key" v-bind="play('GridRow')">
            <CalendarHeatmap.MonthHeader
              v-if="row.month"
              :month="row.month.month"
              class="heatmap-month"
              v-bind="play('MonthHeader')"
            />
            <CalendarHeatmap.Cell
              v-for="day in row.days"
              :key="day.date"
              :date="day.date"
              class="heatmap-cell"
              v-bind="play('Cell')"
            />
          </CalendarHeatmap.GridRow>
        </CalendarHeatmap.GridBody>
      </CalendarHeatmap.Grid>
    </CalendarHeatmap.Viewport>
    <div class="heatmap-footer">
      <CalendarHeatmap.ActiveDay class="heatmap-active" v-bind="play('ActiveDay')" />
      <CalendarHeatmap.Legend class="heatmap-legend" v-bind="play('Legend')">
        <CalendarHeatmap.LegendItem
          v-for="(text, value) in LEVELS"
          :key="value"
          :level="value"
          class="heatmap-legend-label"
          v-bind="play('LegendItem')"
          >{{ text }}</CalendarHeatmap.LegendItem
        >
      </CalendarHeatmap.Legend>
    </div>
  </CalendarHeatmap.Root>
</template>
