import { Component, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'
import { DateRangePicker } from '@hamur/ui-angular/date-range-picker'
import { Field } from '@hamur/ui-angular/field'
@Component({
  selector: 'date-range-picker-two-months-example',
  imports: [Field, DateRangePicker, Calendar],
  template: `
    <div class="stack">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Trip</label>
        <ng-container
          hamurDateRangePickerRoot
          locale="en-US"
          today="2026-11-07"
          [visibleMonths]="2"
          (valueChange)="trip.set($event.value)"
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
            <div
              hamurDatePickerPositioner
              [sideOffset]="8"
              [collisionPadding]="{ top: 72, right: 8, bottom: 8, left: 8 }"
            >
              <div hamurDatePickerPopup class="popover date-picker-popup">
                <div hamurDatePickerCalendar class="calendar">
                  <div class="calendar-header">
                    <button hamurCalendarPrevButton class="calendar-nav">‹</button>
                    <button hamurCalendarNextButton class="calendar-nav">›</button>
                  </div>
                  <div class="calendar-months">
                    @for (offset of offsets; track offset) {
                      <div class="calendar-month">
                        <h2 hamurCalendarHeading [offset]="offset" class="calendar-heading"></h2>
                        <table
                          hamurCalendarGrid
                          [offset]="offset"
                          class="calendar-grid"
                          #grid="hamurCalendarGrid"
                        >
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
                    }
                  </div>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <p class="muted">Trip: {{ trip() ? trip()!.start + ' to ' + trip()!.end : 'none' }}</p>
    </div>
  `,
})
export default class Example {
  offsets = [0, 1]
  trip = signal<{ start: string; end: string } | null>(null)
}
