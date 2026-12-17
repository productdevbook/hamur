// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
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
} from '../../angular/calendar-heatmap/calendar-heatmap.ts'
import {
  expectCalendarHeatmap,
  expectCells,
  expectLegend,
  expectSelect,
  levels,
  props,
} from '../calendar-heatmap-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

async function interact(action: () => void) {
  action()
  await flush()
}

@Component({
  imports: [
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
  ],
  template: `
    <div
      uiCalendarHeatmap
      class="mt-7"
      [data]="props.data"
      [today]="props.today"
      [start]="props.start"
      [end]="props.end"
      selectionMode="single"
    >
      <div uiCalendarHeatmapViewport>
        <table uiCalendarHeatmapGrid #grid="uiCalendarHeatmapGrid">
          <caption uiCalendarHeatmapCaption>
            Contributions
          </caption>
          <thead uiCalendarHeatmapGridHeader>
            <tr uiCalendarHeatmapGridRow>
              <td uiCalendarHeatmapCornerCell></td>
              @for (month of grid.layout().months; track month.month) {
                <th uiCalendarHeatmapMonthHeader [month]="month.month"></th>
              }
            </tr>
          </thead>
          <tbody uiCalendarHeatmapGridBody>
            @for (row of grid.layout().rows; track row.key) {
              <tr uiCalendarHeatmapGridRow>
                <th uiCalendarHeatmapWeekdayHeader [weekday]="row.weekday!.weekday"></th>
                @for (day of row.days; track day.date) {
                  <td uiCalendarHeatmapCell [date]="day.date"></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div uiCalendarHeatmapActiveDay></div>
      <div uiCalendarHeatmapLegend>
        @for (level of levels; track level) {
          <span uiCalendarHeatmapLegendItem [level]="level"></span>
        }
      </div>
    </div>
  `,
})
class Example {
  readonly props = props
  readonly levels = levels
}

describe('CalendarHeatmap', () => {
  it('renders the grid, its headers and its caption with their classes', async () => {
    await render(Example)
    expectCalendarHeatmap('mt-7')
  })

  it('writes each day its level, its name and today', async () => {
    await render(Example)
    expectCells()
  })

  it('draws a legend item per level and an empty active day', async () => {
    await render(Example)
    expectLegend()
  })

  it('marks a day selected when it is pressed with selectionMode single', async () => {
    await render(Example)
    await expectSelect(interact)
  })
})
