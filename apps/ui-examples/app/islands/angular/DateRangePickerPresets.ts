import { Component, signal } from '@angular/core'
import type { DateString } from '@hamur/ui-core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { DateRangePicker } from '@hamur/ui-angular/date-range-picker'
import { Field } from '@hamur/ui-angular/field'

// Presets are functions of `today`, which the picker passes in: no clock read in render.
const parse = (date: DateString) => new Date(`${date}T00:00:00Z`)
const iso = (date: Date) => date.toISOString().slice(0, 10) as DateString

@Component({
  selector: 'date-range-picker-presets-example',
  imports: [Field, DateRangePicker, Calendar],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Report period</label>
        <ng-container
          hamurDateRangePickerRoot
          locale="en-US"
          today="2026-11-07"
          (valueChange)="period.set($event.value)"
        >
          <div hamurDateRangePickerControl class="date-field date-picker-control">
            <div
              hamurDateRangePickerInput
              type="start"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <span hamurDateRangePickerSeparator class="date-range-picker-separator">–</span>
            <div
              hamurDateRangePickerInput
              type="end"
              class="date-field-input date-range-picker-input"
            >
              <div hamurDateFieldInput></div>
            </div>
            <button hamurDatePickerTrigger class="date-picker-trigger">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
              </svg>
            </button>
          </div>
          <ng-template hamurDatePickerPortal>
            <div hamurDatePickerPositioner [sideOffset]="8">
              <div hamurDatePickerPopup class="popover date-picker-popup date-picker-with-presets">
                <div role="group" aria-label="Presets" class="date-picker-presets">
                  <button hamurDatePickerPreset class="date-picker-preset" [value]="nextSevenDays">
                    Next 7 days
                  </button>
                  <button hamurDatePickerPreset class="date-picker-preset" [value]="thisMonth">
                    This month
                  </button>
                </div>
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
      </div>
      <p class="muted">
        Period: {{ period() ? period()!.start + ' to ' + period()!.end : 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  nextSevenDays = (today: DateString) => {
    const end = parse(today)
    end.setUTCDate(end.getUTCDate() + 6)
    return { start: today, end: iso(end) }
  }
  thisMonth = (today: DateString) => {
    const date = parse(today)
    const year = date.getUTCFullYear()
    const month = date.getUTCMonth()
    return {
      start: iso(new Date(Date.UTC(year, month, 1))),
      end: iso(new Date(Date.UTC(year, month + 1, 0))),
    }
  }
  period = signal<{ start: string; end: string } | null>(null)
}
