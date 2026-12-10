import { Component, signal } from '@angular/core'
import {
  Scheduler,
  type SchedulerAgendaData,
  type SchedulerEventData,
  type SchedulerSegment,
} from '@hamur/ui-angular/scheduler'

const events: SchedulerEventData[] = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch with Ana', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
  { id: 'brunch', title: 'Brunch', start: '2026-11-14T11:00', end: '2026-11-14T12:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))

@Component({
  selector: 'scheduler-agenda-example',
  imports: [Scheduler],
  template: `
    <div class="stack">
      <div
        hamurSchedulerRoot
        class="scheduler"
        defaultView="agenda"
        [events]="events"
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T10:40"
        defaultDate="2026-11-10"
      >
        <div class="scheduler-toolbar">
          <button hamurSchedulerPrevButton class="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button hamurSchedulerNextButton class="button button-square">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <h2 hamurSchedulerHeading class="scheduler-heading"></h2>
        </div>
        <div hamurSchedulerAgenda class="scheduler-agenda">
          <ng-template hamurSchedulerAgendaContent let-agenda>
            @for (day of withEvents(agenda); track day.date) {
              <div hamurSchedulerAgendaDay [date]="day.date" class="scheduler-agenda-day">
                <h3 hamurSchedulerAgendaHeading class="scheduler-agenda-heading"></h3>
                @for (segment of day.events; track segment.id + segment.date) {
                  <div
                    hamurSchedulerEvent
                    [event]="find(segment.id)"
                    [segment]="segment"
                    class="scheduler-event"
                    (action)="opened.set('Opened ' + find(segment.id).title)"
                  >
                    <span class="scheduler-event-time">{{ time(segment) }}</span>
                    {{ find(segment.id).title }}
                  </div>
                }
              </div>
            }
            <div hamurSchedulerEmpty class="muted">No events in these days.</div>
          </ng-template>
        </div>
      </div>
      <p class="muted scheduler-log">{{ opened() }}</p>
    </div>
  `,
})
export default class Example {
  events = events
  opened = signal('Nothing opened yet.')
  find(id: string) {
    return byId.get(id)!
  }
  withEvents(agenda: SchedulerAgendaData) {
    return agenda.days.filter((day) => day.events.length > 0)
  }
  time(segment: SchedulerSegment) {
    return segment.allDay ? 'All day' : `${segment.start.slice(11)} to ${segment.end.slice(11)}`
  }
}
