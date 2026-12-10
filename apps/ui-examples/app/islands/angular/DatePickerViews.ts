import { Component } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { DatePicker } from '@hamur/ui-angular/date-picker'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-picker-views-example',
  imports: [Field, DatePicker, Calendar],
  template: `
    <div hamurFieldRoot name="birthday" class="field">
      <label hamurFieldLabel>Birth date</label>
      <ng-container
        hamurDatePickerRoot
        locale="en-US"
        today="2026-11-07"
        max="2026-11-07"
        [autoComplete]="'bday'"
        [views]="['day', 'year']"
      >
        <div hamurDatePickerControl class="date-field date-picker-control">
          <div hamurDatePickerInput class="date-field-input" #input="hamurDateFieldInput">
            @for (segment of input.segments(); track segment.index) {
              @if (segment.editable) {
                <input hamurDatePickerSegment [segment]="segment" class="date-field-segment" />
              } @else {
                <span hamurDatePickerSegment [segment]="segment" class="date-field-segment"></span>
              }
            }
          </div>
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
                  <div class="calendar-caption">
                    <h2 hamurCalendarHeading class="calendar-heading"></h2>
                    <button hamurCalendarViewTrigger class="calendar-view-trigger">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 4.5 6 8l3.5-3.5" />
                      </svg>
                    </button>
                  </div>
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
                <table hamurCalendarYearGrid class="calendar-grid" #years="hamurCalendarYearGrid">
                  <tbody hamurCalendarGridBody>
                    @for (row of years.rows(); track $index) {
                      <tr hamurCalendarGridRow>
                        @for (entry of row; track entry.year) {
                          <td
                            hamurCalendarCell
                            [year]="entry.year"
                            class="calendar-cell calendar-period-cell"
                          >
                            <span hamurCalendarYear class="calendar-period"></span>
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
    </div>
  `,
})
export default class Example {}
