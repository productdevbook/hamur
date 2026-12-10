import { Component } from '@angular/core'
import { YearRangeCalendar } from '@hamur/ui/angular/year-range-calendar/year-range-calendar'

@Component({
  selector: 'ui-year-range-calendar-demo',
  imports: [YearRangeCalendar],
  template: `
    <div
      uiYearRangeCalendar
      aria-label="Seasons"
      today="2026-11-07"
      locale="en-US"
      [defaultValue]="{ start: '2022', end: '2025' }"
      class="rounded-lg border"
    ></div>
  `,
})
export default class Example {}
