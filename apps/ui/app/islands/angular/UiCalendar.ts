import { Component } from '@angular/core'
import { Calendar } from '@hamur/ui/angular/calendar/calendar'

@Component({
  selector: 'ui-calendar-demo',
  imports: [Calendar],
  template: `<div uiCalendar aria-label="Appointment date" class="rounded-lg border"></div>`,
})
export default class Example {}
