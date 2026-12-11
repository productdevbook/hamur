import { Component, signal } from '@angular/core'
import { Scheduler, type SchedulerEventData, type SchedulerRange } from '@hamur/ui-angular/scheduler'

const events: SchedulerEventData[] = [
  { id: 'clinic', title: 'Clinic', start: '2026-11-10T09:00', end: '2026-11-10T11:00' },
  { id: 'rounds', title: 'Rounds', start: '2026-11-12T08:00', end: '2026-11-12T09:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const at = (value: string) => value.replace('T', ' ')

@Component({
  selector: 'scheduler-unavailable-example',
  imports: [Scheduler],
  template: `
    <div class="stack">
      <div
        hamurSchedulerRoot
        class="scheduler"
        defaultView="workWeek"
        [events]="events"
        [value]="value()"
        (valueChange)="value.set($event.value)"
        [isSlotUnavailable]="isSlotUnavailable"
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="14:00"
      >
        <div hamurSchedulerGrid class="scheduler-grid" aria-label="Book an appointment">
          <ng-template hamurSchedulerGridContent let-grid>
            <div hamurSchedulerGridHeader>
              <div hamurSchedulerGridRow class="scheduler-row">
                <div hamurSchedulerHeaderCell class="scheduler-header-cell"></div>
                @for (day of grid.days; track day.date) {
                  <div
                    hamurSchedulerHeaderCell
                    [date]="day.date"
                    class="scheduler-header-cell"
                  ></div>
                }
              </div>
            </div>
            <div hamurSchedulerGridBody>
              @for (row of grid.rows; track row.time) {
                <div hamurSchedulerGridRow class="scheduler-row">
                  <div
                    hamurSchedulerRowHeader
                    [time]="row.hourStart ? row.time : undefined"
                    class="scheduler-row-header"
                  ></div>
                  @for (slot of row.slots; track slot.start) {
                    <div hamurSchedulerSlot [start]="slot.start" class="scheduler-slot">
                      @for (segment of slot.events; track segment.id + segment.date) {
                        <div
                          hamurSchedulerEvent
                          [event]="find(segment.id)"
                          [segment]="segment"
                          class="scheduler-event"
                        >
                          {{ find(segment.id).title }}
                        </div>
                      }
                      @if (grid.placeholder?.slot === slot.start) {
                        <div hamurSchedulerPlaceholder class="scheduler-placeholder"></div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </ng-template>
        </div>
      </div>
      <p class="muted scheduler-log">{{ selected() }}</p>
    </div>
  `,
})
export default class Example {
  events = events
  value = signal<SchedulerRange | null>(null)
  // The lunch hour every day, and Friday from noon.
  isSlotUnavailable = (start: string) =>
    start.slice(11, 13) === '12' || (start.startsWith('2026-11-13') && start.slice(11) >= '12:00')
  find(id: string) {
    return byId.get(id)!
  }
  selected() {
    const value = this.value()
    return value ? `Selected ${at(value.start)} to ${at(value.end)}` : 'Nothing selected'
  }
}
