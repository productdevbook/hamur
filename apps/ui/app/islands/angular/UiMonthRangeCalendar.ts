import { Component } from '@angular/core'
import { MonthRangeCalendar } from '@hamur/ui/angular/month-range-calendar/month-range-calendar'

@Component({
  selector: 'ui-month-range-calendar-demo',
  imports: [MonthRangeCalendar],
  template: `
    <div
      uiMonthRangeCalendar
      aria-label="Reporting period"
      today="2026-11-07"
      locale="en-US"
      [defaultValue]="{ start: '2026-04', end: '2026-06' }"
      class="rounded-lg border"
    ></div>
  `,
})
export default class Example {}
