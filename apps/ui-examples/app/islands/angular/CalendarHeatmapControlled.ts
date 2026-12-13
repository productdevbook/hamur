import { Component, computed, signal } from '@angular/core'
import { CalendarHeatmap } from '@hamur/ui-angular/calendar-heatmap'

type Day = `${number}-${number}-${number}`
type Range = { start: Day; end: Day } | null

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

const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const shortDate = (date: string) => short.format(new Date(`${date}T00:00:00Z`))

@Component({
  selector: 'calendar-heatmap-controlled-example',
  imports: [CalendarHeatmap],
  template: `
    <div class="heatmap-stack">
      <div
        hamurCalendarHeatmapRoot
        class="heatmap"
        [data]="data"
        start="2026-01-01"
        end="2026-03-31"
        today="2026-03-10"
        selectionMode="range"
        [value]="value()"
        (valueChange)="onValueChange($event.value)"
        [labels]="labels"
      >
        <div hamurCalendarHeatmapViewport class="heatmap-viewport">
          <table hamurCalendarHeatmapGrid class="heatmap-grid" #grid="hamurCalendarHeatmapGrid">
            <thead hamurCalendarHeatmapGridHeader>
              <tr hamurCalendarHeatmapGridRow>
                <td hamurCalendarHeatmapCornerCell class="heatmap-corner"></td>
                @for (month of grid.layout().months; track month.month) {
                  <th
                    hamurCalendarHeatmapMonthHeader
                    [month]="month.month"
                    class="heatmap-month"
                  ></th>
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
                    <td hamurCalendarHeatmapCell [date]="day.date" class="heatmap-cell"></td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      <p class="muted">{{ summary() }}</p>
      <button type="button" class="button" (click)="value.set(null)">Clear</button>
    </div>
  `,
})
export default class Example {
  readonly data = deploys()
  readonly labels = { grid: 'Deploys, {range}' }
  readonly value = signal<Range>({ start: '2026-03-02', end: '2026-03-06' })
  onValueChange(next: unknown) {
    this.value.set(next as Range)
  }
  readonly summary = computed(() => {
    const range = this.value()
    if (!range) return 'No days selected'
    let total = 0
    for (const [date, count] of Object.entries(this.data)) {
      if (date >= range.start && date <= range.end) total += count
    }
    return `${total} deploys from ${shortDate(range.start)} to ${shortDate(range.end)}`
  })
}
