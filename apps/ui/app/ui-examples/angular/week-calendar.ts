import { Component } from '@angular/core'
import { WeekCalendar } from '@/components/ui/week-calendar/week-calendar'

@Component({
  selector: 'ui-week-calendar-demo',
  imports: [WeekCalendar],
  template: `
    <div
      uiWeekCalendar
      aria-label="Reporting week"
      locale="en-US"
      today="2026-11-11"
      defaultValue="2026-11-11"
      class="rounded-lg border"
    ></div>
  `,
})
export class Example {}
