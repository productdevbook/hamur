<script setup lang="ts">
import { h } from 'vue'
import { CalendarHeatmap } from '@hamur/ui-vue/calendar-heatmap'
import { Tooltip } from '@hamur/ui-vue/tooltip'
import { play } from './_play'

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

const tooltip = Tooltip.createHandle()
</script>

<template>
  <CalendarHeatmap.Root
    class="heatmap"
    :data="data"
    :today="TODAY"
    :get-aria-value-text="contributionsText"
    v-bind="play('Root')"
  >
    <CalendarHeatmap.Viewport class="heatmap-viewport" v-bind="play('Viewport')">
      <CalendarHeatmap.Grid class="heatmap-grid" v-slot="layout" v-bind="play('Grid')">
        <CalendarHeatmap.Caption class="sr-only" v-bind="play('Caption')">
          Contributions in the last year
        </CalendarHeatmap.Caption>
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
            <Tooltip.Trigger
              v-for="day in row.days"
              :key="day.date"
              :handle="tooltip"
              :render="
                h(CalendarHeatmap.Cell, { date: day.date, class: 'heatmap-cell', ...play('Cell') })
              "
            />
          </CalendarHeatmap.GridRow>
        </CalendarHeatmap.GridBody>
      </CalendarHeatmap.Grid>
    </CalendarHeatmap.Viewport>
    <Tooltip.Root :handle="tooltip">
      <Tooltip.Portal>
        <Tooltip.Positioner side="top" :side-offset="8">
          <Tooltip.Popup class="tooltip">
            <CalendarHeatmap.ActiveDay v-bind="play('ActiveDay')" />
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
    <div class="heatmap-footer">
      <CalendarHeatmap.ActiveDay class="heatmap-active" v-bind="play('ActiveDay')" />
      <CalendarHeatmap.Legend class="heatmap-legend" v-bind="play('Legend')">
        <span aria-hidden="true">Less</span>
        <CalendarHeatmap.LegendItem
          v-for="level in [0, 1, 2, 3, 4]"
          :key="level"
          :level="level"
          class="heatmap-legend-item"
          v-bind="play('LegendItem')"
        />
        <span aria-hidden="true">More</span>
      </CalendarHeatmap.Legend>
    </div>
  </CalendarHeatmap.Root>
</template>
