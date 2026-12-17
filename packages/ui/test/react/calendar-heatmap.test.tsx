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
} from '../../react/calendar-heatmap.tsx'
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
  <CalendarHeatmap {...props} className="mt-7" selectionMode="single">
    <CalendarHeatmapViewport>
      <CalendarHeatmapGrid>
        {(layout) => (
          <>
            <CalendarHeatmapCaption>Contributions</CalendarHeatmapCaption>
            <CalendarHeatmapGridHeader>
              <CalendarHeatmapGridRow>
                <CalendarHeatmapCornerCell />
                {layout.months.map((month) => (
                  <CalendarHeatmapMonthHeader key={month.month} month={month.month} />
                ))}
              </CalendarHeatmapGridRow>
            </CalendarHeatmapGridHeader>
            <CalendarHeatmapGridBody>
              {layout.rows.map((row) => (
                <CalendarHeatmapGridRow key={row.key}>
                  <CalendarHeatmapWeekdayHeader weekday={row.weekday!.weekday} />
                  {row.days.map((day) => (
                    <CalendarHeatmapCell key={day.date} date={day.date} />
                  ))}
                </CalendarHeatmapGridRow>
              ))}
            </CalendarHeatmapGridBody>
          </>
        )}
      </CalendarHeatmapGrid>
    </CalendarHeatmapViewport>
    <CalendarHeatmapActiveDay />
    <CalendarHeatmapLegend>
      {levels.map((level) => (
        <CalendarHeatmapLegendItem key={level} level={level} />
      ))}
    </CalendarHeatmapLegend>
  </CalendarHeatmap>
)

describe('CalendarHeatmap', () => {
  it('renders the grid, its headers and its caption with their classes', async () => {
    await render(<Example />)
    expectCalendarHeatmap('mt-7')
  })

  it('writes each day its level, its name and today', async () => {
    await render(<Example />)
    expectCells()
  })

  it('draws a legend item per level and an empty active day', async () => {
    await render(<Example />)
    expectLegend()
  })

  it('marks a day selected when it is pressed with selectionMode single', async () => {
    await render(<Example />)
    await expectSelect(interact)
  })
})
