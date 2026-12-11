import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-multiple-example',
  imports: [Calendar],
  template: `
    <div class="stack">
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Workout days"
        locale="en-US"
        today="2026-11-07"
        multiple
        [maxSelected]="5"
        [defaultValue]="['2026-11-10', '2026-11-12']"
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
      <p class="muted">Selected ({{ value().length }} of 5): {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string[]>(['2026-11-10', '2026-11-12'])
}
