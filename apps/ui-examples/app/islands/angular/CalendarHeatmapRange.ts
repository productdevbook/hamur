import { Component } from '@angular/core'
import { CalendarHeatmap } from '@hamur/ui-angular/calendar-heatmap'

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

@Component({
  selector: 'calendar-heatmap-range-example',
  imports: [CalendarHeatmap],
  template: `
    <div
      hamurCalendarHeatmapRoot
      class="heatmap heatmap-vertical"
      [data]="data"
      start="2026-01-01"
      end="2026-06-30"
      today="2026-03-10"
      [firstDayOfWeek]="1"
      orientation="vertical"
      [levels]="4"
      [getLevel]="level"
      [getAriaValueText]="distance"
      [labels]="labels"
    >
      <div hamurCalendarHeatmapViewport class="heatmap-viewport">
        <table hamurCalendarHeatmapGrid class="heatmap-grid" #grid="hamurCalendarHeatmapGrid">
          <thead hamurCalendarHeatmapGridHeader>
            <tr hamurCalendarHeatmapGridRow>
              <td hamurCalendarHeatmapCornerCell class="heatmap-corner"></td>
              @for (weekday of grid.layout().weekdays; track weekday.weekday) {
                <th
                  hamurCalendarHeatmapWeekdayHeader
                  [weekday]="weekday.weekday"
                  class="heatmap-weekday"
                ></th>
              }
            </tr>
          </thead>
          <tbody hamurCalendarHeatmapGridBody>
            @for (row of grid.layout().rows; track row.key) {
              <tr hamurCalendarHeatmapGridRow>
                @if (row.month) {
                  <th
                    hamurCalendarHeatmapMonthHeader
                    [month]="row.month.month"
                    class="heatmap-month"
                  ></th>
                }
                @for (day of row.days; track day.date) {
                  <td hamurCalendarHeatmapCell [date]="day.date" class="heatmap-cell"></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div class="heatmap-footer">
        <div hamurCalendarHeatmapActiveDay class="heatmap-active"></div>
        <div hamurCalendarHeatmapLegend class="heatmap-legend">
          @for (text of legend; track $index) {
            <span hamurCalendarHeatmapLegendItem [level]="$index" class="heatmap-legend-label">{{
              text
            }}</span>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly data = runs()
  readonly labels = { grid: 'Runs, {range}' }
  readonly legend = ['No run', 'Under 7 km', '7 to 11 km', '12 km or more']
  readonly distance = (value: number) => `${value} km`
  readonly level = (value: number) => (value >= 12 ? 3 : value >= 7 ? 2 : 1)
}
