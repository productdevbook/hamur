import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { DatePicker } from '@hamur/ui-angular/date-picker'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
@Component({
  selector: 'date-picker-form-example',
  imports: [Form, Field, DatePicker, Calendar],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="due" class="field">
        <label hamurFieldLabel>Due date</label>
        <ng-container hamurDatePickerRoot locale="en-US" today="2026-11-07" required>
          <div hamurDatePickerControl class="date-field date-picker-control">
            <div hamurDatePickerInput class="date-field-input"></div>
            <button hamurDatePickerTrigger class="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </button>
          </div>
          <ng-template hamurDatePickerPortal>
            <div hamurDatePickerPositioner [sideOffset]="8">
              <div hamurDatePickerPopup class="popover date-picker-popup">
                <div hamurDatePickerCalendar class="calendar">
                  <div class="calendar-header">
                    <button hamurCalendarPrevButton class="calendar-nav">‹</button>
                    <h2 hamurCalendarHeading class="calendar-heading"></h2>
                    <button hamurCalendarNextButton class="calendar-nav">›</button>
                  </div>
                  <table hamurCalendarGrid class="calendar-grid" #grid="hamurCalendarGrid">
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
              </div>
            </div>
          </ng-template>
        </ng-container>
        <div hamurFieldError class="error"></div>
      </div>
      <button class="button" type="submit">Save</button>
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
