import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-controlled-month-example',
  imports: [Calendar],
  template: `
    <div class="stack">
      <div class="button-row">
        <button class="button" type="button" (click)="month.set('2026-11')">This month</button>
        <button class="button" type="button" (click)="month.set('2027-03')">March 2027</button>
      </div>
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Date"
        locale="en-US"
        today="2026-11-07"
        [visibleMonth]="month()"
        (visibleMonthChange)="month.set($event.value); reason.set($event.details.reason)"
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
      <p class="muted">Month: {{ month() }}. Last reason: {{ reason() }}</p>
    </div>
  `,
})
export default class Example {
  // A month as the calendar takes it: `YYYY-MM`.
  month = signal<`${number}-${number}`>('2026-11')
  reason = signal('none')
}
