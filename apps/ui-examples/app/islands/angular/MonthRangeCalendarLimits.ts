import { Component, computed, signal } from '@angular/core'
import { MonthRangeCalendar } from '@hamur/ui-angular/month-range-calendar'

@Component({
  selector: 'month-range-calendar-limits-example',
  imports: [MonthRangeCalendar],
  template: `
    <div class="stack">
      <div
        hamurMonthRangeCalendarRoot
        class="calendar"
        aria-label="Lease"
        aria-describedby="month-range-calendar-limits-rule"
        locale="en-US"
        today="2026-11-07"
        min="2026-11"
        max="2027-10"
        [isMonthUnavailable]="isClosed"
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
          #grid="hamurCalendarMonthGrid"
        >
          <tbody hamurMonthRangeCalendarGridBody>
            @for (row of grid.rows(); track $index) {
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
      <p id="month-range-calendar-limits-rule" class="muted">
        From November 2026 to October 2027. December is closed.
      </p>
      <p class="muted">Lease: {{ label() }}</p>
    </div>
  `,
})
export default class Example {
  isClosed = (month: string) => month.endsWith('-12')
  lease = signal<{ start: string; end: string } | null>(null)
  label = computed(() => {
    const range = this.lease()
    return range ? `${range.start} to ${range.end}` : 'none'
  })
}
