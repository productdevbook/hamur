import { Component, signal } from '@angular/core'
import { YearRangeCalendar } from '@hamur/ui-angular/year-range-calendar'

@Component({
  selector: 'year-range-calendar-example',
  imports: [YearRangeCalendar],
  template: `
    <div class="stack">
      <div
        hamurYearRangeCalendarRoot
        class="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        [defaultValue]="{ start: '2021', end: '2024' }"
        (valueChange)="$event.value && range.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurYearRangeCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurYearRangeCalendarHeading class="calendar-heading"></h2>
          <button hamurYearRangeCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurYearRangeCalendarYearGrid class="calendar-grid" #years="hamurCalendarYearGrid">
          <tbody hamurYearRangeCalendarGridBody>
            @for (row of years.rows(); track $index) {
              <tr hamurYearRangeCalendarGridRow>
                @for (entry of row; track entry.year) {
                  <td
                    hamurYearRangeCalendarCell
                    [year]="entry.year"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurYearRangeCalendarYear class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">Model years: {{ range().start }} to {{ range().end }}</p>
    </div>
  `,
})
export default class Example {
  range = signal({ start: '2021', end: '2024' })
}
