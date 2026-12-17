import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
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
} from '../../vue/calendar-heatmap'
import {
  expectCalendarHeatmap,
  expectCells,
  expectLegend,
  expectSelect,
  levels,
  props,
} from '../calendar-heatmap-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await nextTick()
  await nextTick()
}

const Example = () =>
  render(() =>
    h(CalendarHeatmap, { ...props, class: 'mt-7', selectionMode: 'single' }, () => [
      h(CalendarHeatmapViewport, null, () =>
        h(CalendarHeatmapGrid, null, {
          default: (layout: {
            months: { month: string }[]
            rows: { key: string; weekday: { weekday: number } | null; days: { date: string }[] }[]
          }) => [
            h(CalendarHeatmapCaption, null, () => 'Contributions'),
            h(CalendarHeatmapGridHeader, null, () =>
              h(CalendarHeatmapGridRow, null, () => [
                h(CalendarHeatmapCornerCell),
                ...layout.months.map((month) =>
                  h(CalendarHeatmapMonthHeader, { key: month.month, month: month.month }),
                ),
              ]),
            ),
            h(CalendarHeatmapGridBody, null, () =>
              layout.rows.map((row) =>
                h(CalendarHeatmapGridRow, { key: row.key }, () => [
                  h(CalendarHeatmapWeekdayHeader, { weekday: row.weekday!.weekday }),
                  ...row.days.map((day) =>
                    h(CalendarHeatmapCell, { key: day.date, date: day.date }),
                  ),
                ]),
              ),
            ),
          ],
        }),
      ),
      h(CalendarHeatmapActiveDay),
      h(CalendarHeatmapLegend, null, () =>
        levels.map((level) => h(CalendarHeatmapLegendItem, { key: level, level })),
      ),
    ]),
  )

describe('CalendarHeatmap', () => {
  it('renders the grid, its headers and its caption with their classes', async () => {
    await Example()
    expectCalendarHeatmap('mt-7')
  })

  it('writes each day its level, its name and today', async () => {
    await Example()
    expectCells()
  })

  it('draws a legend item per level and an empty active day', async () => {
    await Example()
    expectLegend()
  })

  it('marks a day selected when it is pressed with selectionMode single', async () => {
    await Example()
    await expectSelect(interact)
  })
})
