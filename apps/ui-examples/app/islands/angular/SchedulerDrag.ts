import { Component, signal } from '@angular/core'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
} from '@hamur/ui-angular/scheduler'

const at = (value: string) => value.replace('T', ' ')

@Component({
  selector: 'scheduler-drag-example',
  imports: [Scheduler],
  template: `
    <div class="stack">
      <div
        hamurSchedulerRoot
        class="scheduler"
        defaultView="workWeek"
        [events]="events()"
        (eventChange)="move($event.value)"
        locale="en-US"
        today="2026-11-10"
        now="2026-11-10T08:20"
        defaultDate="2026-11-10"
        minTime="08:00"
        maxTime="13:00"
      >
        <div hamurSchedulerGrid class="scheduler-grid" aria-label="Team week">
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
                        <button
                          hamurSchedulerMoveHandle
                          [event]="find(segment.id)"
                          [segment]="segment"
                          class="scheduler-handle scheduler-move"
                        ></button>
                        <button
                          hamurSchedulerResizeHandle
                          edge="start"
                          [event]="find(segment.id)"
                          [segment]="segment"
                          class="scheduler-handle scheduler-resize"
                        ></button>
                        <button
                          hamurSchedulerResizeHandle
                          edge="end"
                          [event]="find(segment.id)"
                          [segment]="segment"
                          class="scheduler-handle scheduler-resize"
                        ></button>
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
      <p class="muted scheduler-log">{{ log() }}</p>
    </div>
  `,
})
export default class Example {
  events = signal<SchedulerEventData[]>([
    { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'focus', title: 'Focus time', start: '2026-11-11T10:00', end: '2026-11-11T12:00' },
    { id: 'retro', title: 'Retro', start: '2026-11-12T11:00', end: '2026-11-12T12:00' },
  ])
  log = signal('Drag an event, or a handle at its edge.')
  find(id: string) {
    return this.events().find((event) => event.id === id)!
  }
  move(change: SchedulerEventChange) {
    const title = this.find(change.id).title
    this.events.update((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
    this.log.set(`${title}: ${at(change.start)} to ${at(change.end)}`)
  }
}
