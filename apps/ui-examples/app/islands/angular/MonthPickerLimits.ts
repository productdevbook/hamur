import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MonthCalendar } from '@hamur/ui-angular/month-calendar'
import { MonthPicker } from '@hamur/ui-angular/month-picker'

@Component({
  selector: 'month-picker-limits-example',
  imports: [Field, MonthPicker, MonthCalendar],
  template: `
    <div hamurFieldRoot name="invoice" class="field">
      <label hamurFieldLabel>Invoice month</label>
      <ng-container
        hamurMonthPickerRoot
        locale="en-US"
        today="2026-11-07"
        min="2026-03"
        max="2027-02"
      >
        <div hamurMonthPickerControl class="date-field date-picker-control">
          <div hamurMonthPickerInput class="date-field-input" #input="hamurDateFieldInput">
            @for (segment of input.segments(); track segment.index) {
              @if (segment.editable) {
                <input hamurMonthPickerSegment [segment]="segment" class="date-field-segment" />
              } @else {
                <span hamurMonthPickerSegment [segment]="segment" class="date-field-segment"></span>
              }
            }
          </div>
          <button hamurMonthPickerClear class="date-field-clear">×</button>
          <button hamurMonthPickerTrigger class="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </button>
        </div>
        <ng-template hamurMonthPickerPortal>
          <div hamurMonthPickerPositioner [sideOffset]="8">
            <div hamurMonthPickerPopup class="popover date-picker-popup">
              <div hamurMonthPickerCalendar class="calendar">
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
                <table
                  hamurMonthCalendarMonthGrid
                  class="calendar-grid"
                  #months="hamurCalendarMonthGrid"
                >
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
                <table
                  hamurMonthCalendarYearGrid
                  class="calendar-grid"
                  #years="hamurCalendarYearGrid"
                >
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
              <button hamurMonthPickerClose class="button date-picker-close">Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
