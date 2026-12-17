<script setup lang="ts">
import { h } from 'vue'
import {
  CalendarHeatmap,
  CalendarHeatmapActiveDay,
  CalendarHeatmapCaption,
  CalendarHeatmapCell,
  CalendarHeatmapCornerCell,
  CalendarHeatmapGrid,
  CalendarHeatmapGridBody,
  CalendarHeatmapGridHeader,
  CalendarHeatmapGridRow,
  CalendarHeatmapLegend,
  CalendarHeatmapLegendItem,
  CalendarHeatmapMonthHeader,
  CalendarHeatmapViewport,
  CalendarHeatmapWeekdayHeader,
} from '@hamur/ui/vue/calendar-heatmap'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/vue/tooltip'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-vue/tooltip'

const TODAY = '2026-03-10'

/** A year of contributions, the same on every render: a seeded sequence, quieter at weekends. */
function contributions(end: string) {
  const data: Record<string, number> = {}
  const day = new Date(`${end}T00:00:00Z`)
  let seed = 11
  for (let index = 0; index < 366; index += 1) {
    seed = (seed * 16807) % 2147483647
    const weekend = day.getUTCDay() % 6 === 0
    if (seed % 100 >= (weekend ? 70 : 22)) {
      data[day.toISOString().slice(0, 10)] = 1 + (seed % (weekend ? 3 : 14))
    }
    day.setUTCDate(day.getUTCDate() - 1)
  }
  return data
}

const data = contributions(TODAY)
const plural = new Intl.PluralRules('en-US')
const contributionsText = (value: number) =>
  `${value} ${plural.select(value) === 'one' ? 'contribution' : 'contributions'}`

const tooltip = TooltipPrimitive.createHandle()
</script>

<!-- No shadcn Calendar Heatmap; the content follows the headless one's demo. -->
<template>
  <CalendarHeatmap :data="data" :today="TODAY" :get-aria-value-text="contributionsText">
    <CalendarHeatmapViewport>
      <CalendarHeatmapGrid v-slot="layout">
        <CalendarHeatmapCaption>Contributions in the last year</CalendarHeatmapCaption>
        <CalendarHeatmapGridHeader>
          <CalendarHeatmapGridRow>
            <CalendarHeatmapCornerCell />
            <CalendarHeatmapMonthHeader
              v-for="month in layout.months"
              :key="month.month"
              :month="month.month"
            />
          </CalendarHeatmapGridRow>
        </CalendarHeatmapGridHeader>
        <CalendarHeatmapGridBody>
          <CalendarHeatmapGridRow v-for="row in layout.rows" :key="row.key">
            <CalendarHeatmapWeekdayHeader :weekday="row.weekday!.weekday" />
            <TooltipTrigger
              v-for="day in row.days"
              :key="day.date"
              :handle="tooltip"
              :render="h(CalendarHeatmapCell, { date: day.date })"
            />
          </CalendarHeatmapGridRow>
        </CalendarHeatmapGridBody>
      </CalendarHeatmapGrid>
    </CalendarHeatmapViewport>
    <Tooltip :handle="tooltip">
      <TooltipContent side="top" :side-offset="8">
        <CalendarHeatmapActiveDay />
      </TooltipContent>
    </Tooltip>
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <CalendarHeatmapActiveDay />
      <CalendarHeatmapLegend>
        <span aria-hidden="true">Less</span>
        <CalendarHeatmapLegendItem v-for="level in [0, 1, 2, 3, 4]" :key="level" :level="level" />
        <span aria-hidden="true">More</span>
      </CalendarHeatmapLegend>
    </div>
  </CalendarHeatmap>
</template>
