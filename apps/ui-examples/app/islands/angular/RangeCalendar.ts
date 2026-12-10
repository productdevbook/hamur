import { Component, signal } from '@angular/core'
import { RangeCalendar } from '@hamur/ui-angular/range-calendar'

@Component({
  selector: 'range-calendar-example',
  imports: [RangeCalendar],
  template: `
    <div class="stack">
      <div
        hamurRangeCalendarRoot
        class="calendar"
        aria-label="Stay"
        locale="en-US"
        today="2026-11-07"
        [defaultValue]="{ start: '2026-11-10', end: '2026-11-13' }"
        (valueChange)="stay.set($event.value)"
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
      <p class="muted">Check-in {{ stay().start }}, check-out {{ stay().end }}</p>
    </div>
  `,
})
export default class Example {
  stay = signal({ start: '2026-11-10', end: '2026-11-13' })
}
