import { Component } from '@angular/core'
import { MonthCalendar } from '@/components/ui/month-calendar/month-calendar'

@Component({
  selector: 'ui-month-calendar-demo',
  imports: [MonthCalendar],
  template: `
    <div
      uiMonthCalendar
      aria-label="Billing month"
      today="2026-11-07"
      locale="en-US"
      class="rounded-lg border"
    ></div>
  `,
})
export class Example {}
