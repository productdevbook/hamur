import { Component } from '@angular/core'
import { RangeCalendar } from '@hamur/ui/angular/range-calendar/range-calendar'

@Component({
  selector: 'ui-range-calendar-demo',
  imports: [RangeCalendar],
  template: `
    <div uiRangeCalendar aria-label="Stay" today="2026-11-07" [defaultValue]="{ start: '2026-11-10', end: '2026-11-13' }" [visibleMonths]="2" class="rounded-lg border"></div>
  `,
})
export default class Example {}
