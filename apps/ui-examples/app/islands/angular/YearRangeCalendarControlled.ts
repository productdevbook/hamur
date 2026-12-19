import { Component, computed, signal } from '@angular/core'
import { YearRangeCalendar } from '@hamur/ui-angular/year-range-calendar'

@Component({
  selector: 'year-range-calendar-controlled-example',
  imports: [YearRangeCalendar],
  template: `
    <div class="stack">
      <div class="button-row">
        <button class="button" type="button" (click)="years.set({ start: '2020', end: '2023' })">
          2020 to 2023
        </button>
        <button class="button" type="button" (click)="years.set({ start: '2024', end: '2026' })">
          2024 to 2026
        </button>
        <button class="button" type="button" (click)="years.set(null)">Clear</button>
      </div>
      <div
        hamurYearRangeCalendarRoot
        class="calendar"
        aria-label="Model years"
        locale="en-US"
        today="2026-11-07"
        [value]="years()"
        (valueChange)="$event.value && years.set($event.value)"
      >
        <div class="calendar-header">
          <button hamurYearRangeCalendarPrevButton class="calendar-nav">‹</button>
          <h2 hamurYearRangeCalendarHeading class="calendar-heading"></h2>
          <button hamurYearRangeCalendarNextButton class="calendar-nav">›</button>
        </div>
        <table hamurYearRangeCalendarYearGrid class="calendar-grid" #grid="hamurCalendarYearGrid">
          <tbody hamurYearRangeCalendarGridBody>
            @for (row of grid.rows(); track $index) {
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
      <p class="muted">Model years: {{ label() }}</p>
    </div>
  `,
})
export default class Example {
  years = signal<{ start: string; end: string } | null>({ start: '2021', end: '2024' })
  label = computed(() => {
    const range = this.years()
    return range ? `${range.start} to ${range.end}` : 'none'
  })
}
