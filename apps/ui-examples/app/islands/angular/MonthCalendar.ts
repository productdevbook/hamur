import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MonthCalendar } from '@hamur/ui-angular/month-calendar'

@Component({
  selector: 'month-calendar-example',
  imports: [Field, MonthCalendar],
  template: `
    <div hamurFieldRoot name="billing" class="field">
      <label hamurFieldLabel>Billing month</label>
      <div
        hamurMonthCalendarRoot
        class="calendar"
        locale="en-US"
        today="2026-11-07"
        min="2026-01"
        max="2027-12"
        defaultValue="2026-11"
      >
        <div class="calendar-header">
          <button hamurMonthCalendarPrevButton class="calendar-nav">‹</button>
          <div class="calendar-caption">
            <h2 hamurMonthCalendarHeading class="calendar-heading"></h2>
            <button hamurMonthCalendarViewTrigger class="calendar-view-trigger">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </button>
          </div>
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
        <table hamurMonthCalendarYearGrid class="calendar-grid" #years="hamurCalendarYearGrid">
          <tbody hamurMonthCalendarGridBody>
            @for (row of years.rows(); track $index) {
              <tr hamurMonthCalendarGridRow>
                @for (entry of row; track entry.year) {
                  <td
                    hamurMonthCalendarCell
                    [year]="entry.year"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurMonthCalendarYear class="calendar-period"></span>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export default class Example {}
