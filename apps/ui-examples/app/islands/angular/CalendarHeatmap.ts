import { Component } from '@angular/core'
import { CalendarHeatmap } from '@hamur/ui-angular/calendar-heatmap'
import { Tooltip, createTooltipHandle } from '@hamur/ui-angular/tooltip'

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

const plural = new Intl.PluralRules('en-US')

@Component({
  selector: 'calendar-heatmap-example',
  imports: [CalendarHeatmap, Tooltip],
  template: `
    <div
      hamurCalendarHeatmapRoot
      class="heatmap"
      [data]="data"
      [today]="today"
      [getAriaValueText]="contributionsText"
    >
      <div hamurCalendarHeatmapViewport class="heatmap-viewport">
        <table hamurCalendarHeatmapGrid class="heatmap-grid" #grid="hamurCalendarHeatmapGrid">
          <caption hamurCalendarHeatmapCaption class="sr-only">
            Contributions in the last year
          </caption>
          <thead hamurCalendarHeatmapGridHeader>
            <tr hamurCalendarHeatmapGridRow>
              <td hamurCalendarHeatmapCornerCell class="heatmap-corner"></td>
              @for (month of grid.layout().months; track month.month) {
                <th hamurCalendarHeatmapMonthHeader [month]="month.month" class="heatmap-month"></th>
              }
            </tr>
          </thead>
          <tbody hamurCalendarHeatmapGridBody>
            @for (row of grid.layout().rows; track row.key) {
              <tr hamurCalendarHeatmapGridRow>
                <th
                  hamurCalendarHeatmapWeekdayHeader
                  [weekday]="row.weekday!.weekday"
                  class="heatmap-weekday"
                ></th>
                @for (day of row.days; track day.date) {
                  <td
                    hamurCalendarHeatmapCell
                    hamurTooltipTrigger
                    [handle]="tooltip"
                    [date]="day.date"
                    class="heatmap-cell"
                  ></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <ng-container hamurTooltipRoot [handle]="tooltip">
        <ng-template hamurTooltipPortal>
          <div hamurTooltipPositioner side="top" [sideOffset]="8">
            <div hamurTooltipPopup class="tooltip">
              <div hamurCalendarHeatmapActiveDay></div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <div class="heatmap-footer">
        <div hamurCalendarHeatmapActiveDay class="heatmap-active"></div>
        <div hamurCalendarHeatmapLegend class="heatmap-legend">
          <span aria-hidden="true">Less</span>
          @for (level of levels; track level) {
            <span hamurCalendarHeatmapLegendItem [level]="level" class="heatmap-legend-item"></span>
          }
          <span aria-hidden="true">More</span>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly today = TODAY
  readonly data = contributions(TODAY)
  readonly levels = [0, 1, 2, 3, 4]
  readonly tooltip = createTooltipHandle()
  readonly contributionsText = (value: number) =>
    `${value} ${plural.select(value) === 'one' ? 'contribution' : 'contributions'}`
}
