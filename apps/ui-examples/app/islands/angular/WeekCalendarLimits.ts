import { Component, signal } from '@angular/core'
import { WeekCalendar } from '@hamur/ui-angular/week-calendar'

@Component({
  selector: 'week-calendar-limits-example',
  imports: [WeekCalendar],
  template: `
    <div class="stack">
      <div
        hamurWeekCalendarRoot
        class="calendar"
        aria-label="Sprint"
        aria-describedby="week-calendar-limits-rule"
        locale="en-US"
        today="2026-11-11"
        min="2026-11-08"
        max="2026-12-13"
        [isWeekUnavailable]="isBooked"
        (valueChange)="value.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurWeekCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurWeekCalendarHeading class="calendar-heading"></h2>
          <button hamurWeekCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table
          hamurWeekCalendarGrid
          class="calendar-grid week-calendar-grid"
          #grid="hamurWeekCalendarGrid"
        >
          <thead hamurWeekCalendarGridHeader>
            <tr hamurWeekCalendarGridRow>
              <th hamurWeekCalendarWeekNumberHeaderCell class="calendar-weekday">Wk</th>
              @for (weekday of grid.weekdays(); track weekday.index) {
                <th
                  hamurWeekCalendarHeaderCell
                  [weekday]="weekday.index"
                  class="calendar-weekday"
                ></th>
              }
            </tr>
          </thead>
          <tbody hamurWeekCalendarGridBody>
            @for (entry of grid.weeks(); track entry.week.start) {
              <tr hamurWeekCalendarRow [value]="entry.week.start" class="week-calendar-row">
                <th hamurWeekCalendarWeekNumber class="week-calendar-number"></th>
                @for (day of entry.days; track day.date) {
                  <td hamurWeekCalendarCell [date]="day.date" class="week-calendar-cell">
                    <span hamurWeekCalendarDay class="calendar-day"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p id="week-calendar-limits-rule" class="muted">
        Weeks from November 8 to December 13. The week of November 22 is booked.
      </p>
      <p class="muted">Sprint: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  readonly value = signal<string | null>(null)
  readonly isBooked = (week: { start: string }) => week.start === '2026-11-22'
}
