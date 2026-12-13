<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarHeatmap } from '@hamur/ui-vue/calendar-heatmap'
import { play } from './_play'

type Range = { start: string; end: string } | null

/** Deploys in the first quarter of 2026, the same on every render. */
function deploys() {
  const data: Record<string, number> = {}
  const day = new Date('2026-01-01T00:00:00Z')
  let seed = 3
  while (day.getUTCMonth() < 3) {
    seed = (seed * 16807) % 2147483647
    if (day.getUTCDay() % 6 !== 0 && seed % 10 < 7) {
      data[day.toISOString().slice(0, 10)] = 1 + (seed % 6)
    }
    day.setUTCDate(day.getUTCDate() + 1)
  }
  return data
}

const data = deploys()
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const shortDate = (date: string) => short.format(new Date(`${date}T00:00:00Z`))

const value = ref<Range>({ start: '2026-03-02', end: '2026-03-06' })
const summary = computed(() => {
  const range = value.value
  if (!range) return 'No days selected'
  let total = 0
  for (const [date, count] of Object.entries(data)) {
    if (date >= range.start && date <= range.end) total += count
  }
  return `${total} deploys from ${shortDate(range.start)} to ${shortDate(range.end)}`
})
</script>

<template>
  <div class="heatmap-stack">
    <CalendarHeatmap.Root
      class="heatmap"
      :data="data"
      start="2026-01-01"
      end="2026-03-31"
      today="2026-03-10"
      selection-mode="range"
      :value="value"
      :labels="{ grid: 'Deploys, {range}' }"
      v-bind="play('Root')"
      @value-change="(next: unknown) => (value = next as Range)"
    >
      <CalendarHeatmap.Viewport class="heatmap-viewport" v-bind="play('Viewport')">
        <CalendarHeatmap.Grid class="heatmap-grid" v-slot="layout" v-bind="play('Grid')">
          <CalendarHeatmap.GridHeader v-bind="play('GridHeader')">
            <CalendarHeatmap.GridRow v-bind="play('GridRow')">
              <CalendarHeatmap.CornerCell class="heatmap-corner" v-bind="play('CornerCell')" />
              <CalendarHeatmap.MonthHeader
                v-for="month in layout.months"
                :key="month.month"
                :month="month.month"
                class="heatmap-month"
                v-bind="play('MonthHeader')"
              />
            </CalendarHeatmap.GridRow>
          </CalendarHeatmap.GridHeader>
          <CalendarHeatmap.GridBody v-bind="play('GridBody')">
            <CalendarHeatmap.GridRow v-for="row in layout.rows" :key="row.key" v-bind="play('GridRow')">
              <CalendarHeatmap.WeekdayHeader
                :weekday="row.weekday!.weekday"
                class="heatmap-weekday"
                v-bind="play('WeekdayHeader')"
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
    </CalendarHeatmap.Root>
    <p class="muted">{{ summary }}</p>
    <button type="button" class="button" @click="value = null">Clear</button>
  </div>
</template>
