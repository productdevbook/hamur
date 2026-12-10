import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-limits-example',
  imports: [Calendar],
  template: `
    <div class="stack">
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Appointment"
        aria-describedby="calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
        [isDateUnavailable]="isWeekend"
        (valueChange)="value.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurCalendarHeading class="calendar-heading"></h2>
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
      </div>
      <p id="calendar-limits-rule" class="muted">
        Weekdays from November 3 to December 18. Weekends are booked.
      </p>
      <p class="muted">Appointment: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string | null>(null)

  // Saturday and Sunday are booked: they can hold focus but not be chosen.
  isWeekend = (date: string) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay()
    return day === 0 || day === 6
  }
}
