import { Component, signal } from '@angular/core'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
  type SchedulerView,
} from '@hamur/ui-angular/scheduler'
import { Toggle } from '@hamur/ui-angular/toggle'
import { ToggleGroup } from '@hamur/ui-angular/toggle-group'

@Component({
  selector: 'scheduler-example',
  imports: [Scheduler, Toggle, ToggleGroup],
  template: `
    <div
      hamurSchedulerRoot
      class="scheduler"
      [view]="view()"
      [events]="events()"
      (eventChange)="move($event.value)"
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T10:40"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="15:00"
    >
      <div class="scheduler-toolbar">
        <button hamurSchedulerPrevButton class="button button-square">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <button hamurSchedulerTodayButton class="button">Today</button>
        <button hamurSchedulerNextButton class="button button-square">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
        <h2 hamurSchedulerHeading class="scheduler-heading"></h2>
        <div
          hamurToggleGroup
          class="toggle-group"
          aria-label="View"
          [value]="[view()]"
          (valueChange)="setView($event.value)"
        >
          <button hamurToggle class="toggle" value="day">Day</button>
          <button hamurToggle class="toggle" value="workWeek">Work week</button>
          <button hamurToggle class="toggle" value="week">Week</button>
        </div>
      </div>
      <div hamurSchedulerGrid class="scheduler-grid">
        <ng-template hamurSchedulerGridContent let-grid>
          <div hamurSchedulerGridHeader>
            <div hamurSchedulerGridRow class="scheduler-row">
              <div hamurSchedulerHeaderCell class="scheduler-header-cell"></div>
              @for (day of grid.days; track day.date) {
                <div hamurSchedulerHeaderCell [date]="day.date" class="scheduler-header-cell"></div>
              }
            </div>
            <div hamurSchedulerGridRow class="scheduler-row">
              <div hamurSchedulerRowHeader class="scheduler-row-header"></div>
              @for (cell of grid.allDay; track cell.date) {
                <div hamurSchedulerSlot [date]="cell.date" class="scheduler-slot scheduler-all-day">
                  @for (segment of cell.events; track segment.id + segment.date) {
                    <div
                      hamurSchedulerEvent
                      [event]="find(segment.id)"
                      [segment]="segment"
                      class="scheduler-event"
                    >
                      {{ find(segment.id).title }}
                    </div>
                  }
                </div>
              }
            </div>
          </div>
          <div hamurSchedulerGridBody>
            @for (row of grid.rows; track row.time; let rowIndex = $index) {
              <div hamurSchedulerGridRow class="scheduler-row">
                <div
                  hamurSchedulerRowHeader
                  [time]="row.hourStart ? row.time : undefined"
                  class="scheduler-row-header"
                ></div>
                @for (slot of row.slots; track slot.start; let dayIndex = $index) {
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
                    @if (rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date) {
                      <div hamurSchedulerNowIndicator class="scheduler-now"></div>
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
  events = signal<SchedulerEventData[]>([
    { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
    { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
    { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
    { id: 'offsite', title: 'Team offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
  ])
  view = signal<SchedulerView>('week')
  find(id: string) {
    return this.events().find((event) => event.id === id)!
  }
  move(change: SchedulerEventChange) {
    this.events.update((current) =>
      current.map((event) =>
        event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
      ),
    )
  }
  setView(next: readonly string[]) {
    if (next[0]) this.view.set(next[0] as SchedulerView)
  }
}
