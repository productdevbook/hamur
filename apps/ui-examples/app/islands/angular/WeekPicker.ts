import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { WeekCalendar } from '@hamur/ui-angular/week-calendar'
import { WeekPicker } from '@hamur/ui-angular/week-picker'

@Component({
  selector: 'week-picker-example',
  imports: [Field, WeekPicker, WeekCalendar],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Reporting week</label>
      <ng-container hamurWeekPickerRoot locale="en-US" today="2026-11-11">
        <button hamurWeekPickerTrigger class="week-picker-trigger">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
          <span hamurWeekPickerValue class="week-picker-value"></span>
        </button>
        <ng-template hamurWeekPickerPortal>
          <div hamurWeekPickerPositioner [sideOffset]="8">
            <div hamurWeekPickerPopup class="popover date-picker-popup">
              <div hamurWeekPickerCalendar class="calendar">
                <div class="calendar-header">
                  <button hamurWeekCalendarPrevButton class="calendar-nav">‹</button>
                  <h2 hamurWeekCalendarHeading class="calendar-heading"></h2>
                  <button hamurWeekCalendarNextButton class="calendar-nav">›</button>
                </div>
                <table
                  hamurWeekCalendarGrid
                  class="calendar-grid week-calendar-grid"
                  #grid="hamurWeekCalendarGrid"
                >
                  <thead hamurWeekCalendarGridHeader>
                    <tr hamurWeekCalendarGridRow>
                      <th hamurWeekCalendarWeekNumberHeaderCell class="calendar-weekday">Wk</th>
                      @for (weekday of grid.weekdays(); track weekday.index) {
                        <th
                          hamurWeekCalendarHeaderCell
                          [weekday]="weekday.index"
                          class="calendar-weekday"
                        ></th>
                      }
                    </tr>
                  </thead>
                  <tbody hamurWeekCalendarGridBody>
                    @for (entry of grid.weeks(); track entry.week.start) {
                      <tr hamurWeekCalendarRow [value]="entry.week.start" class="week-calendar-row">
                        <th hamurWeekCalendarWeekNumber class="week-calendar-number"></th>
                        @for (day of entry.days; track day.date) {
                          <td hamurWeekCalendarCell [date]="day.date" class="week-calendar-cell">
                            <span hamurWeekCalendarDay class="calendar-day"></span>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <button hamurWeekPickerClose class="button date-picker-close">Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {}
