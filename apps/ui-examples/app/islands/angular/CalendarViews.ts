import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-views-example',
  imports: [Calendar],
  template: `
    <div class="stack">
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Start date"
        locale="en-US"
        today="2026-11-07"
        defaultValue="2026-11-12"
        (valueChange)="value.set($event.value)"
        (viewChange)="view.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurCalendarPrevButton class="calendar-nav">‹</button>
          <div class="calendar-caption">
            <h2 hamurCalendarHeading class="calendar-heading"></h2>
            <button hamurCalendarViewTrigger class="calendar-view-trigger">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </button>
          </div>
          <button hamurCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurCalendarGrid class="calendar-grid" #grid="hamurCalendarGrid">
          <thead hamurCalendarGridHeader>
            <tr hamurCalendarGridRow>
              @for (weekday of grid.weekdays(); track weekday.index) {
                <th hamurCalendarHeaderCell [weekday]="weekday.index" class="calendar-weekday"></th>
              }
            </tr>
          </thead>
          <tbody hamurCalendarGridBody>
            @for (week of grid.weeks(); track $index) {
              <tr hamurCalendarGridRow>
                @for (day of week; track day.date) {
                  <td hamurCalendarCell [date]="day.date" class="calendar-cell">
                    <span hamurCalendarDay class="calendar-day"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
        <table hamurCalendarMonthGrid class="calendar-grid" #months="hamurCalendarMonthGrid">
          <tbody hamurCalendarGridBody>
            @for (row of months.rows(); track $index) {
              <tr hamurCalendarGridRow>
                @for (entry of row; track entry.month) {
                  <td
                    hamurCalendarCell
                    [month]="entry.month"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurCalendarMonth class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
        <table hamurCalendarYearGrid class="calendar-grid" #years="hamurCalendarYearGrid">
          <tbody hamurCalendarGridBody>
            @for (row of years.rows(); track $index) {
              <tr hamurCalendarGridRow>
                @for (entry of row; track entry.year) {
                  <td
                    hamurCalendarCell
                    [year]="entry.year"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurCalendarYear class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">View: {{ view() }}. Date: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  view = signal('day')
  value = signal<string | null>('2026-11-12')
}
