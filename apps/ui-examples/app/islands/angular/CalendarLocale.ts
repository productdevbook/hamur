import { Component, computed, signal } from '@angular/core'
import { Calendar } from '@hamur/ui-angular/calendar'

@Component({
  selector: 'calendar-locale-example',
  imports: [Calendar],
  template: `
    <div class="stack">
      <div class="calendar-locales" role="group" aria-label="Locale">
        @for (entry of locales; track entry.locale) {
          <button
            type="button"
            class="calendar-chip"
            [attr.aria-pressed]="entry.locale === locale()"
            (click)="locale.set(entry.locale)"
          >
            {{ entry.locale }}
          </button>
        }
      </div>
      <label class="row">
        <input
          type="checkbox"
          [checked]="monday()"
          (change)="monday.set($any($event.target).checked)"
        />
        firstDayOfWeek=1 (Monday)
      </label>
      <div
        hamurCalendarRoot
        class="calendar"
        aria-label="Date"
        [attr.dir]="current().dir"
        [locale]="locale()"
        [firstDayOfWeek]="monday() ? 1 : undefined"
        today="2026-11-07"
        defaultValue="2026-11-12"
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
      <p class="muted">
        {{ locale() }}, {{ current().dir === 'rtl' ? 'right to left' : 'left to right' }}, weeks
        start on
        {{ monday() ? 'Monday' : current().weekStart }}
      </p>
    </div>
  `,
})
export default class Example {
  locales = [
    { locale: 'en-US', dir: 'ltr', weekStart: 'Sunday' },
    { locale: 'de-DE', dir: 'ltr', weekStart: 'Monday' },
    { locale: 'ar-EG', dir: 'rtl', weekStart: 'Saturday' },
  ] as const
  locale = signal<string>('ar-EG')
  monday = signal(false)
  current = computed(() => this.locales.find((entry) => entry.locale === this.locale())!)
}
