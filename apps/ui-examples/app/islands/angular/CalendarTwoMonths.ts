import { Component } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-two-months-example',
  imports: [Calendar],
  template: `
    <div
      hamurCalendarRoot
      class="calendar"
      aria-label="Departure"
      locale="en-US"
      today="2026-11-07"
      [visibleMonths]="2"
      defaultValue="2026-11-20"
    >
      <div class="calendar-header">
        <button hamurCalendarPrevButton class="calendar-nav">‹</button>
        <button hamurCalendarNextButton class="calendar-nav">›</button>
      </div>
      <div class="calendar-months">
        @for (offset of offsets; track offset) {
          <div class="calendar-month">
            <h2 hamurCalendarHeading [offset]="offset" class="calendar-heading"></h2>
            <table
              hamurCalendarGrid
              [offset]="offset"
              class="calendar-grid"
              #grid="hamurCalendarGrid"
            >
              <thead hamurCalendarGridHeader>
                <tr hamurCalendarGridRow>
                  @for (weekday of grid.weekdays(); track weekday.index) {
                    <th
                      hamurCalendarHeaderCell
                      [weekday]="weekday.index"
                      class="calendar-weekday"
                    ></th>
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
        }
      </div>
    </div>
  `,
})
export default class Example {
  offsets = [0, 1]
}
