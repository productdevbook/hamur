import { Component } from '@angular/core'
import { Calendar } from '@/components/ui/calendar/calendar'

@Component({
  selector: 'ui-calendar-demo',
  imports: [Calendar],
  template: `<div uiCalendar aria-label="Appointment date" class="rounded-lg border"></div>`,
})
export class Example {}
