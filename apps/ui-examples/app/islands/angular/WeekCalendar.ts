import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { WeekCalendar } from '@hamur/ui-angular/week-calendar'

@Component({
  selector: 'week-calendar-example',
  imports: [Field, WeekCalendar],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel class="calendar-label">Reporting week</label>
      <div
        hamurWeekCalendarRoot
        class="calendar"
        locale="en-US"
        today="2026-11-11"
        defaultValue="2026-11-11"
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
    </div>
  `,
})
export default class Example {}
