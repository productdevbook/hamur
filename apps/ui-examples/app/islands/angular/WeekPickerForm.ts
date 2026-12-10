import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { WeekCalendar } from '@hamur/ui-angular/week-calendar'
import { WeekPicker } from '@hamur/ui-angular/week-picker'

@Component({
  selector: 'week-picker-form-example',
  imports: [Form, Field, WeekPicker, WeekCalendar],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="leave" class="field">
        <label hamurFieldLabel>Week of leave</label>
        <ng-container
          hamurWeekPickerRoot
          locale="en-US"
          today="2026-11-11"
          min="2026-11-08"
          max="2026-12-20"
          required
        >
          <button hamurWeekPickerTrigger class="week-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
            <span hamurWeekPickerValue class="week-picker-value"></span>
          </button>
          <ng-template hamurWeekPickerPortal>
            <div hamurWeekPickerPositioner [sideOffset]="8">
              <div hamurWeekPickerPopup class="popover date-picker-popup">
                <div hamurWeekPickerCalendar class="calendar">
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
                        <tr
                          hamurWeekCalendarRow
                          [value]="entry.week.start"
                          class="week-calendar-row"
                        >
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
            </div>
          </ng-template>
        </ng-container>
        <p hamurFieldDescription class="muted">From November 8 to December 20.</p>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Submit</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
