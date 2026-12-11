import { Component } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { DatePicker } from '@hamur/ui-angular/date-picker'
import { Field } from '@hamur/ui-angular/field'
@Component({
  selector: 'date-picker-limits-example',
  imports: [Field, DatePicker, Calendar],
  template: `
    <div hamurFieldRoot class="field" validationMode="onChange">
      <label hamurFieldLabel>Appointment</label>
      <ng-container
        hamurDatePickerRoot
        locale="en-US"
        today="2026-11-07"
        min="2026-11-03"
        max="2026-12-18"
        [isDateUnavailable]="isWeekend"
      >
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
      <p hamurFieldDescription class="muted">
        Weekdays from November 3 to December 18, 2026. Weekends are booked.
      </p>
      <div hamurFieldError class="error" match="rangeUnderflow">
        The first free day is November 3.
      </div>
      <div hamurFieldError class="error" match="rangeOverflow">
        The last free day is December 18.
      </div>
    </div>
  `,
})
export default class Example {
  // Saturday and Sunday are booked: the calendar disables them and a typed one is invalid.
  isWeekend = (date: string) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay()
    return day === 0 || day === 6
  }
}
