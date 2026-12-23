import { Component, computed, signal } from '@angular/core'
import { WheelPicker } from '@hamur/ui-angular/wheel-picker'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const YEARS = Array.from({ length: 12 }, (_, index) => 2024 + index)

const daysIn = (year: number, month: string) =>
  Array.from(
    { length: new Date(Date.UTC(year, MONTHS.indexOf(month) + 1, 0)).getUTCDate() },
    (_, index) => index + 1,
  )

@Component({
  selector: 'wheel-picker-example',
  imports: [WheelPicker],
  template: `
    <div class="stack">
      <div hamurWheelPickerRoot class="wheel-picker" aria-label="Date">
        <div class="wheel-picker-labels">
          <div hamurWheelPickerColumnLabel class="wheel-picker-label">Month</div>
          <div hamurWheelPickerColumnLabel class="wheel-picker-label">Day</div>
          <div hamurWheelPickerColumnLabel class="wheel-picker-label">Year</div>
        </div>
        <div class="wheel-picker-columns">
          <div hamurWheelPickerIndicator class="wheel-picker-indicator"></div>
          <div
            hamurWheelPickerColumn
            class="wheel-picker-column"
            renderBeforeHydration
            [items]="months"
            [value]="month()"
            (valueChange)="month.set($event.value)"
          >
            @for (item of months; track item) {
              <div hamurWheelPickerItem class="wheel-picker-item" [value]="item">{{ item }}</div>
            }
          </div>
          <div
            hamurWheelPickerColumn
            class="wheel-picker-column"
            renderBeforeHydration
            [items]="days()"
            [value]="day()"
            (valueChange)="day.set($event.value)"
          >
            @for (item of days(); track item) {
              <div hamurWheelPickerItem class="wheel-picker-item" [value]="item">{{ item }}</div>
            }
          </div>
          <div
            hamurWheelPickerColumn
            class="wheel-picker-column"
            renderBeforeHydration
            [items]="years"
            [value]="year()"
            (valueChange)="year.set($event.value)"
          >
            @for (item of years; track item) {
              <div hamurWheelPickerItem class="wheel-picker-item" [value]="item">{{ item }}</div>
            }
          </div>
        </div>
      </div>
      <p class="muted">Date: {{ month() }} {{ day() }}, {{ year() }}</p>
    </div>
  `,
})
export default class Example {
  months = MONTHS
  years = YEARS
  month = signal('January')
  day = signal(31)
  year = signal(2027)
  days = computed(() => daysIn(this.year(), this.month()))
}
