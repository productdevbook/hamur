import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { YearCalendar } from '@hamur/ui-angular/year-calendar'

@Component({
  selector: 'year-calendar-example',
  imports: [Field, YearCalendar],
  template: `
    <div hamurFieldRoot name="graduation" class="field">
      <label hamurFieldLabel>Graduation year</label>
      <div hamurYearCalendarRoot class="calendar" locale="en-US" today="2026-11-07" max="2026">
        <div class="calendar-header">
          <button hamurYearCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurYearCalendarHeading class="calendar-heading"></h2>
          <button hamurYearCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurYearCalendarYearGrid class="calendar-grid" #years="hamurCalendarYearGrid">
          <tbody hamurYearCalendarGridBody>
            @for (row of years.rows(); track $index) {
              <tr hamurYearCalendarGridRow>
                @for (entry of row; track entry.year) {
                  <td
                    hamurYearCalendarCell
                    [year]="entry.year"
                    class="calendar-cell calendar-period-cell"
                  >
                    <span hamurYearCalendarYear class="calendar-period"></span>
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
