import { Component } from '@angular/core'
import { YearCalendar } from '@hamur/ui/angular/year-calendar/year-calendar'

@Component({
  selector: 'ui-year-calendar-demo',
  imports: [YearCalendar],
  template: `
    <div
      uiYearCalendar
      aria-label="Graduation year"
      today="2026-11-07"
      locale="en-US"
      class="rounded-lg border"
    ></div>
  `,
})
export default class Example {}
