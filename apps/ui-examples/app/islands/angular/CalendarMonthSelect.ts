import {
  afterRenderEffect,
  Component,
  computed,
  signal,
  viewChild,
  type ElementRef,
} from '@angular/core'
import { Calendar, getCalendarMonthOptions, getCalendarYearOptions } from '@hamur/ui-angular/calendar'
import { Select } from '@hamur/ui-angular/select'

type Month = `${number}-${number}`

@Component({
  selector: 'calendar-month-select-example',
  imports: [Calendar, Select],
  template: `
    <div class="stack">
      <div class="calendar-selects">
        <label class="field">
          Month
          <select #monthSelect class="input" (change)="pickMonth($event)">
            @for (option of months(); track option.value) {
              <option
                [value]="option.value"
                [disabled]="option.disabled"
                [attr.selected]="option.value === month() ? '' : null"
              >
                {{ option.label }}
              </option>
            }
          </select>
        </label>
        <ng-container
          hamurSelectRoot
          [items]="years"
          [value]="year()"
          (valueChange)="pickYear($event.value)"
        >
          <div class="field">
            <div hamurSelectLabel class="select-label">Year</div>
            <button hamurSelectTrigger class="select">
              <span hamurSelectValue class="select-value"></span>
              <span hamurSelectIcon class="select-icon"></span>
            </button>
          </div>
          <ng-template hamurSelectPortal>
            <div hamurSelectPositioner class="select-positioner" [sideOffset]="6">
              <div hamurSelectPopup class="select-popup">
                <div hamurSelectList class="select-list">
                  @for (option of years; track option.value) {
                    <div hamurSelectItem [value]="option.value" class="select-item">
                      <span hamurSelectItemIndicator class="select-item-indicator">✓</span>
                      <div hamurSelectItemText class="select-item-text">{{ option.label }}</div>
                    </div>
                  }
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Delivery date"
        locale="en-US"
        today="2026-11-07"
        [visibleMonth]="month()"
        (visibleMonthChange)="month.set($event.value)"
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
      <p class="muted">Month: {{ month() }}</p>
    </div>
  `,
})
export default class Example {
  years = getCalendarYearOptions('en-US', '2016', '2036')
  month = signal<Month>('2026-11')
  year = computed(() => this.month().split('-')[0] as `${number}`)
  months = computed(() => getCalendarMonthOptions('en-US', this.year()))

  monthSelect = viewChild<ElementRef<HTMLSelectElement>>('monthSelect')

  constructor() {
    afterRenderEffect(() => {
      const select = this.monthSelect()?.nativeElement
      if (select) select.value = this.month()
    })
  }

  pickMonth(event: Event) {
    this.month.set((event.target as HTMLSelectElement).value as Month)
  }

  pickYear(next: string | null) {
    if (next) this.month.set(`${next}-${this.month().split('-')[1]}` as Month)
  }
}
