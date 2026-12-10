import { Component } from '@angular/core'
import { RangeCalendar } from '@/components/ui/range-calendar/range-calendar'

@Component({
  selector: 'ui-range-calendar-demo',
  imports: [RangeCalendar],
  template: `
    <div uiRangeCalendar aria-label="Stay" [visibleMonths]="2" class="rounded-lg border"></div>
  `,
})
export class Example {}
