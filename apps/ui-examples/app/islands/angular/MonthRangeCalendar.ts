import { Component, signal } from '@angular/core'
import { MonthRangeCalendar } from '@hamur/ui-angular/month-range-calendar'

@Component({
  selector: 'month-range-calendar-example',
  imports: [MonthRangeCalendar],
  template: `
    <div class="stack">
      <div
        hamurMonthRangeCalendarRoot
        class="calendar"
        aria-label="Lease"
        locale="en-US"
        today="2026-11-07"
        [defaultValue]="{ start: '2026-03', end: '2026-06' }"
        (valueChange)="$event.value && lease.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurMonthRangeCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurMonthRangeCalendarHeading class="calendar-heading"></h2>
          <button hamurMonthRangeCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table
          hamurMonthRangeCalendarMonthGrid
          class="calendar-grid"
          #months="hamurCalendarMonthGrid"
        >
          <tbody hamurMonthRangeCalendarGridBody>
            @for (row of months.rows(); track $index) {
              <tr hamurMonthRangeCalendarGridRow>
                @for (entry of row; track entry.month) {
                  <td
                    hamurMonthRangeCalendarCell
                    [month]="entry.month"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurMonthRangeCalendarMonth class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">Lease: {{ lease().start }} to {{ lease().end }}</p>
    </div>
  `,
})
export default class Example {
  lease = signal({ start: '2026-03', end: '2026-06' })
}
