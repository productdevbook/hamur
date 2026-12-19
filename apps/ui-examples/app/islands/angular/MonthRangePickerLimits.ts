import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { MonthRangeCalendar } from '@hamur/ui-angular/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-angular/month-range-picker'

@Component({
  selector: 'month-range-picker-limits-example',
  imports: [Field, MonthRangePicker, MonthRangeCalendar],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="window" class="field">
        <label hamurFieldLabel>Planning window</label>
        <ng-container
          hamurMonthRangePickerRoot
          locale="en-US"
          today="2026-11-07"
          min="2026-02"
          max="2026-10"
          (valueChange)="period.set($event.value)"
        >
          <div hamurMonthRangePickerControl class="date-field date-picker-control">
            <div
              hamurMonthRangePickerInput
              type="start"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <span hamurMonthRangePickerSeparator class="date-range-picker-separator">–</span>
            <div
              hamurMonthRangePickerInput
              type="end"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <button hamurMonthRangePickerClear class="date-field-clear">×</button>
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
                    <button hamurMonthRangeCalendarPrevButton class="calendar-nav">‹</button>
                    <h2 hamurMonthRangeCalendarHeading class="calendar-heading"></h2>
                    <button hamurMonthRangeCalendarNextButton class="calendar-nav">›</button>
                  </div>
                  <table
                    hamurMonthRangeCalendarMonthGrid
                    class="calendar-grid"
                    #months="hamurCalendarMonthGrid"
                  >
                    <tbody hamurMonthRangeCalendarGridBody>
                      @for (row of months.rows(); track $index) {
                        <tr hamurMonthRangeCalendarGridRow>
                          @for (entry of row; track entry.month) {
                            <td
                              hamurMonthRangeCalendarCell
                              [month]="entry.month"
                              class="calendar-cell calendar-period-cell"
                            >
                              <span hamurMonthRangeCalendarMonth class="calendar-period"></span>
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
      <p class="muted">
        Window: {{ period() ? period()!.start + ' to ' + period()!.end : 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  period = signal<{ start: string; end: string } | null>(null)
}
