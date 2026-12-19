import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { YearCalendar } from '@hamur/ui-angular/year-calendar'
import { YearPicker } from '@hamur/ui-angular/year-picker'

@Component({
  selector: 'year-picker-pages-example',
  imports: [Field, YearPicker, YearCalendar],
  template: `
    <div hamurFieldRoot name="graduation" class="field">
      <label hamurFieldLabel>Graduation year</label>
      <ng-container
        hamurYearPickerRoot
        locale="en-US"
        today="2026-11-07"
        [yearsPerPage]="6"
        [columns]="3"
      >
        <div hamurYearPickerControl class="date-field date-picker-control">
          <div hamurYearPickerInput class="date-field-input" #input="hamurDateFieldInput">
            @for (segment of input.segments(); track segment.index) {
              @if (segment.editable) {
                <input hamurYearPickerSegment [segment]="segment" class="date-field-segment" />
              } @else {
                <span hamurYearPickerSegment [segment]="segment" class="date-field-segment"></span>
              }
            }
          </div>
          <button hamurYearPickerClear class="date-field-clear">×</button>
          <button hamurYearPickerTrigger class="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </button>
        </div>
        <ng-template hamurYearPickerPortal>
          <div hamurYearPickerPositioner [sideOffset]="8">
            <div hamurYearPickerPopup class="popover date-picker-popup">
              <div hamurYearPickerCalendar class="calendar">
                <div class="calendar-header">
                  <button hamurYearCalendarPrevButton class="calendar-nav">‹</button>
                  <h2 hamurYearCalendarHeading class="calendar-heading"></h2>
                  <button hamurYearCalendarNextButton class="calendar-nav">›</button>
                </div>
                <table
                  hamurYearCalendarYearGrid
                  class="calendar-grid"
                  #years="hamurCalendarYearGrid"
                >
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
              <button hamurYearPickerClose class="button date-picker-close">Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
