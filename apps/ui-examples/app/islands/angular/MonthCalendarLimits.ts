import { Component, signal } from '@angular/core'
import { MonthCalendar } from '@hamur/ui-angular/month-calendar'

@Component({
  selector: 'month-calendar-limits-example',
  imports: [MonthCalendar],
  template: `
    <div class="stack">
      <div
        hamurMonthCalendarRoot
        class="calendar"
        aria-label="Course start"
        aria-describedby="month-calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        max="2027-10"
        [isMonthUnavailable]="isSummerBreak"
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
      <p id="month-calendar-limits-rule" class="muted">
        From November 2026 to October 2027. No course starts in July or August.
      </p>
      <p class="muted">Start: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  value = signal<string | null>(null)
  isSummerBreak = (month: string) => month.endsWith('-07') || month.endsWith('-08')
}
