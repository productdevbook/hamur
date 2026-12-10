import { Component, signal } from '@angular/core'
import { Scheduler, type SchedulerEventData, type SchedulerSegment } from '@hamur/ui-angular/scheduler'

const events: SchedulerEventData[] = [
  { id: 'kickoff', title: 'Kickoff', start: '2026-11-02T09:00', end: '2026-11-02T10:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'demo', title: 'Demo', start: '2026-11-10T16:00', end: '2026-11-10T17:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-14', allDay: true },
  { id: 'launch', title: 'Launch', start: '2026-11-19T15:00', end: '2026-11-19T16:00' },
  { id: 'party', title: 'Party', start: '2026-11-27T18:00', end: '2026-11-27T21:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const PER_CELL = 2

@Component({
  selector: 'scheduler-month-example',
  imports: [Scheduler],
  template: `
    <div
      hamurSchedulerRoot
      class="scheduler"
      defaultView="month"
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
      <div hamurSchedulerGrid class="scheduler-grid">
        <ng-template hamurSchedulerGridContent let-grid>
          <div hamurSchedulerGridHeader>
            <div hamurSchedulerGridRow class="scheduler-row">
              @for (weekday of grid.weekdays; track weekday.index) {
                <div
                  hamurSchedulerHeaderCell
                  [weekday]="weekday.index"
                  class="scheduler-header-cell"
                ></div>
              }
            </div>
          </div>
          <div hamurSchedulerGridBody>
            @for (week of grid.weeks; track week.days[0].date) {
              <div hamurSchedulerGridRow class="scheduler-row">
                @for (day of week.days; track day.date) {
                  @let shown = visible(day.date, day.events);
                  <div hamurSchedulerSlot [date]="day.date" class="scheduler-cell">
                    <span class="scheduler-cell-day">{{ +day.date.slice(8) }}</span>
                    @for (segment of shown; track segment.id + segment.date) {
                      <div
                        hamurSchedulerEvent
                        [event]="find(segment.id)"
                        [segment]="segment"
                        class="scheduler-event"
                      >
                        {{ find(segment.id).title }}
                      </div>
                    }
                    @if (shown.length < day.events.length) {
                      <button
                        hamurSchedulerMoreButton
                        [date]="day.date"
                        [count]="day.events.length - shown.length"
                        class="scheduler-more"
                        (click)="expanded.set(day.date)"
                      >
                        +{{ day.events.length - shown.length }}
                      </button>
                    }
                  </div>
                }
              </div>
            }
          </div>
        </ng-template>
      </div>
    </div>
  `,
})
export default class Example {
  events = events
  expanded = signal<string | null>(null)
  find(id: string) {
    return byId.get(id)!
  }
  visible(date: string, list: SchedulerSegment[]) {
    return this.expanded() === date ? list : list.slice(0, PER_CELL)
  }
}
