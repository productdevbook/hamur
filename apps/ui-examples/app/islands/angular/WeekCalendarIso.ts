import { Component, computed, signal } from '@angular/core'
import type { DateString } from '@hamur/ui-core'
import {
  WeekCalendar,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
} from '@hamur/ui-angular/week-calendar'

@Component({
  selector: 'week-calendar-iso-example',
  imports: [WeekCalendar],
  template: `
    <div class="stack">
      <div class="calendar-locales" role="group" aria-label="Week rule">
        @for (entry of rules; track entry.rule) {
          <button
            type="button"
            class="calendar-chip"
            [attr.aria-pressed]="entry.rule === rule()"
            (click)="rule.set(entry.rule)"
          >
            {{ entry.label }}
          </button>
        }
      </div>
      <p class="muted">{{ text() }}</p>
      <div
        hamurWeekCalendarRoot
        class="calendar"
        aria-label="Billing week"
        locale="en-US"
        [weekRule]="rule()"
        today="2026-11-11"
        defaultVisibleMonth="2027-01"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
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
      <p class="muted">Week: {{ readout() }}</p>
    </div>
  `,
})
export default class Example {
  readonly rules = [
    { rule: 'locale', label: 'en-US', text: 'Weeks start on Sunday; week 1 holds January 1.' },
    {
      rule: 'iso',
      label: 'ISO 8601',
      text: 'Weeks start on Monday; week 1 holds the first Thursday.',
    },
  ] as const
  readonly rule = signal<'locale' | 'iso'>('iso')
  readonly value = signal<DateString | null>('2027-01-01')
  readonly text = computed(() => this.rules.find((entry) => entry.rule === this.rule())!.text)
  readonly readout = computed(() => {
    const date = this.value()
    if (!date) return 'none'
    const week = getWeekOfDate(date, getWeekRule('en-US', { weekRule: this.rule() }))
    return `${formatWeekString(week)}, ${week.start} to ${week.end}`
  })
}
