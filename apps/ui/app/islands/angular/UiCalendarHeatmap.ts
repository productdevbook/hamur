import { Component } from '@angular/core'
import { TooltipPortal, createTooltipHandle } from '@hamur/ui-angular/tooltip'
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
} from '@hamur/ui/angular/calendar-heatmap/calendar-heatmap'
import { Tooltip, TooltipContent, TooltipTrigger } from '@hamur/ui/angular/tooltip/tooltip'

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

// No shadcn Calendar Heatmap; the content follows the headless one's demo.
@Component({
  selector: 'ui-calendar-heatmap-demo',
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
    Tooltip,
    TooltipContent,
    TooltipPortal,
    TooltipTrigger,
  ],
  template: `
    <div uiCalendarHeatmap [data]="data" [today]="today" [getAriaValueText]="contributionsText">
      <div uiCalendarHeatmapViewport>
        <table uiCalendarHeatmapGrid #grid="uiCalendarHeatmapGrid">
          <caption uiCalendarHeatmapCaption>
            Contributions in the last year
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
                  <td
                    uiCalendarHeatmapCell
                    uiTooltipTrigger
                    [handle]="tooltip"
                    [date]="day.date"
                  ></td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <ng-container uiTooltip [handle]="tooltip">
        <ng-template hamurTooltipPortal>
          <div uiTooltipContent side="top" [sideOffset]="8">
            <div uiCalendarHeatmapActiveDay></div>
          </div>
        </ng-template>
      </ng-container>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div uiCalendarHeatmapActiveDay></div>
        <div uiCalendarHeatmapLegend>
          <span aria-hidden="true">Less</span>
          @for (level of levels; track level) {
            <span uiCalendarHeatmapLegendItem [level]="level"></span>
          }
          <span aria-hidden="true">More</span>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly today = TODAY
  readonly data = data
  readonly levels = [0, 1, 2, 3, 4]
  readonly tooltip = createTooltipHandle()
  readonly contributionsText = contributionsText
}
