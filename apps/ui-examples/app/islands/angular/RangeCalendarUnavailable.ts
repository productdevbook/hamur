import { Component, computed, signal } from '@angular/core'
import { RangeCalendar } from '@hamur/ui-angular/range-calendar'

const booked = ['2026-11-17', '2026-11-18']

function isBlocked(date: string, anchor: string | null) {
  if (booked.includes(date)) return true
  if (anchor === null) return false
  const [from, to] = anchor < date ? [anchor, date] : [date, anchor]
  return booked.some((night) => night > from && night < to)
}

@Component({
  selector: 'range-calendar-unavailable-example',
  imports: [RangeCalendar],
  template: `
    <div class="stack">
      <div
        hamurRangeCalendarRoot
        class="calendar"
        aria-label="Stay"
        aria-describedby="range-calendar-unavailable-rule"
        locale="en-US"
        today="2026-11-07"
        [isDateUnavailable]="isBlocked"
        (valueChange)="stay.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurCalendarHeading class="calendar-heading"></h2>
          <button hamurCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurCalendarGrid class="calendar-grid" #grid="hamurCalendarGrid">
          <thead hamurCalendarGridHeader>
            <tr hamurCalendarGridRow>
              @for (weekday of grid.weekdays(); track weekday.index) {
                <th hamurCalendarHeaderCell [weekday]="weekday.index" class="calendar-weekday"></th>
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
      <p id="range-calendar-unavailable-rule" class="muted">
        November 17 and 18 are booked. A stay cannot cross them.
      </p>
      <p class="muted">Stay: {{ label() }}</p>
    </div>
  `,
})
export default class Example {
  isBlocked = isBlocked
  stay = signal<{ start: string; end: string } | null>(null)
  label = computed(() => {
    const range = this.stay()
    return range ? `${range.start} to ${range.end}` : 'none'
  })
}
