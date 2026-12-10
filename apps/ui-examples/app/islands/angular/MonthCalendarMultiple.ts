import { Component, signal } from '@angular/core'
import { MonthCalendar } from '@hamur/ui-angular/month-calendar'

@Component({
  selector: 'month-calendar-multiple-example',
  imports: [MonthCalendar],
  template: `
    <div class="stack">
      <div
        hamurMonthCalendarRoot
        class="calendar"
        aria-label="Payout months"
        locale="en-US"
        today="2026-11-07"
        multiple
        [maxSelected]="4"
        [defaultValue]="['2026-03', '2026-06']"
        (valueChange)="value.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurMonthCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurMonthCalendarHeading class="calendar-heading"></h2>
          <button hamurMonthCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurMonthCalendarMonthGrid class="calendar-grid" #months="hamurCalendarMonthGrid">
          <tbody hamurMonthCalendarGridBody>
            @for (row of months.rows(); track $index) {
              <tr hamurMonthCalendarGridRow>
                @for (entry of row; track entry.month) {
                  <td
                    hamurMonthCalendarCell
                    [month]="entry.month"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurMonthCalendarMonth class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">Selected ({{ value().length }} of 4): {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string[]>(['2026-03', '2026-06'])
}
