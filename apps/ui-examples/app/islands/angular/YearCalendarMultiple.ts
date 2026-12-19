import { Component, signal } from '@angular/core'
import { YearCalendar } from '@hamur/ui-angular/year-calendar'

@Component({
  selector: 'year-calendar-multiple-example',
  imports: [YearCalendar],
  template: `
    <div class="stack">
      <div
        hamurYearCalendarRoot
        class="calendar"
        aria-label="Publication years"
        locale="en-US"
        today="2026-11-07"
        multiple
        [maxSelected]="3"
        [defaultValue]="['2022', '2024']"
        (valueChange)="years.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurYearCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurYearCalendarHeading class="calendar-heading"></h2>
          <button hamurYearCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurYearCalendarYearGrid class="calendar-grid" #grid="hamurCalendarYearGrid">
          <tbody hamurYearCalendarGridBody>
            @for (row of grid.rows(); track $index) {
              <tr hamurYearCalendarGridRow>
                @for (entry of row; track entry.year) {
                  <td
                    hamurYearCalendarCell
                    [year]="entry.year"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurYearCalendarYear class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">Selected ({{ years().length }} of 3): {{ years().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  years = signal<string[]>(['2022', '2024'])
}
