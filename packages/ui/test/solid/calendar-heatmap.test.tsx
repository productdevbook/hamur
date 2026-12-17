import { For } from 'solid-js'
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
} from '../../solid/calendar-heatmap.tsx'
import {
  expectCalendarHeatmap,
  expectCells,
  expectLegend,
  expectSelect,
  levels,
  props,
} from '../calendar-heatmap-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const Example = () => (
  <CalendarHeatmap {...props} class="mt-7" selectionMode="single">
    <CalendarHeatmapViewport>
      <CalendarHeatmapGrid>
        {(layout) => (
          <>
            <CalendarHeatmapCaption>Contributions</CalendarHeatmapCaption>
            <CalendarHeatmapGridHeader>
              <CalendarHeatmapGridRow>
                <CalendarHeatmapCornerCell />
                <For each={layout.months}>
                  {(month) => <CalendarHeatmapMonthHeader month={month.month} />}
                </For>
              </CalendarHeatmapGridRow>
            </CalendarHeatmapGridHeader>
            <CalendarHeatmapGridBody>
              <For each={layout.rows}>
                {(row) => (
                  <CalendarHeatmapGridRow>
                    <CalendarHeatmapWeekdayHeader weekday={row.weekday!.weekday} />
                    <For each={row.days}>{(day) => <CalendarHeatmapCell date={day.date} />}</For>
                  </CalendarHeatmapGridRow>
                )}
              </For>
            </CalendarHeatmapGridBody>
          </>
        )}
      </CalendarHeatmapGrid>
    </CalendarHeatmapViewport>
    <CalendarHeatmapActiveDay />
    <CalendarHeatmapLegend>
      <For each={levels}>{(level) => <CalendarHeatmapLegendItem level={level} />}</For>
    </CalendarHeatmapLegend>
  </CalendarHeatmap>
)

describe('CalendarHeatmap', () => {
  it('renders the grid, its headers and its caption with their classes', async () => {
    await render(() => <Example />)
    expectCalendarHeatmap('mt-7')
  })

  it('writes each day its level, its name and today', async () => {
    await render(() => <Example />)
    expectCells()
  })

  it('draws a legend item per level and an empty active day', async () => {
    await render(() => <Example />)
    expectLegend()
  })

  it('marks a day selected when it is pressed with selectionMode single', async () => {
    await render(() => <Example />)
    await expectSelect(interact)
  })
})
