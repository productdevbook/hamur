import { Component, signal } from '@angular/core'
import { formatMonth } from '@hamur/ui-core'
import type { MonthRange, MonthString } from '@hamur/ui-core'
import { Field } from '@hamur/ui-angular/field'
import { MonthRangeCalendar } from '@hamur/ui-angular/month-range-calendar'
import { MonthRangePicker } from '@hamur/ui-angular/month-range-picker'

const month = (year: number, index: number) => {
  const date = new Date(Date.UTC(year, index, 1))
  return formatMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 })
}
const parts = (today: MonthString) => today.split('-').map(Number) as [number, number]

@Component({
  selector: 'month-range-picker-example',
  imports: [Field, MonthRangePicker, MonthRangeCalendar],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="period" class="field">
        <label hamurFieldLabel>Reporting period</label>
        <ng-container
          hamurMonthRangePickerRoot
          locale="en-US"
          today="2026-11-07"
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
              <div hamurMonthPickerPopup class="popover date-picker-popup date-picker-with-presets">
                <div role="group" aria-label="Presets" class="date-picker-presets">
                  <button hamurMonthPickerPreset class="date-picker-preset" [value]="thisQuarter">
                    This quarter
                  </button>
                  <button hamurMonthPickerPreset class="date-picker-preset" [value]="lastSixMonths">
                    Last 6 months
                  </button>
                </div>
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
        Period: {{ period() ? period()!.start + ' to ' + period()!.end : 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  thisQuarter = (today: MonthString): MonthRange => {
    const [year, number] = parts(today)
    const first = Math.floor((number - 1) / 3) * 3
    return { start: month(year, first), end: month(year, first + 2) }
  }
  lastSixMonths = (today: MonthString): MonthRange => {
    const [year, number] = parts(today)
    return { start: month(year, number - 6), end: today }
  }
  period = signal<{ start: string; end: string } | null>(null)
}
