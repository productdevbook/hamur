import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { YearRangeCalendar } from '@hamur/ui-angular/year-range-calendar'
import { YearRangePicker } from '@hamur/ui-angular/year-range-picker'

@Component({
  selector: 'year-range-picker-limits-example',
  imports: [Field, YearRangePicker, YearRangeCalendar],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="fiscal" class="field">
        <label hamurFieldLabel>Fiscal years</label>
        <ng-container
          hamurYearRangePickerRoot
          locale="en-US"
          today="2026-11-07"
          min="2012"
          max="2020"
          (valueChange)="published.set($event.value)"
        >
          <div hamurYearRangePickerControl class="date-field date-picker-control">
            <div
              hamurYearRangePickerInput
              type="start"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <span hamurYearRangePickerSeparator class="date-range-picker-separator">–</span>
            <div
              hamurYearRangePickerInput
              type="end"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <button hamurYearRangePickerClear class="date-field-clear">×</button>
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
                    <button hamurYearRangeCalendarPrevButton class="calendar-nav">‹</button>
                    <h2 hamurYearRangeCalendarHeading class="calendar-heading"></h2>
                    <button hamurYearRangeCalendarNextButton class="calendar-nav">›</button>
                  </div>
                  <table
                    hamurYearRangeCalendarYearGrid
                    class="calendar-grid"
                    #years="hamurCalendarYearGrid"
                  >
                    <tbody hamurYearRangeCalendarGridBody>
                      @for (row of years.rows(); track $index) {
                        <tr hamurYearRangeCalendarGridRow>
                          @for (entry of row; track entry.year) {
                            <td
                              hamurYearRangeCalendarCell
                              [year]="entry.year"
                              class="calendar-cell calendar-period-cell"
                            >
                              <span hamurYearRangeCalendarYear class="calendar-period"></span>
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
      <p class="muted">
        Fiscal years: {{ published() ? published()!.start + ' to ' + published()!.end : 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  published = signal<{ start: string; end: string } | null>(null)
}
