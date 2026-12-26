import { Component, signal } from '@angular/core'
import type { SchedulerEventChange, SchedulerEventData } from '@hamur/ui-angular/scheduler'
import {
  Scheduler,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '@hamur/ui/angular/scheduler/scheduler'

@Component({
  selector: 'ui-scheduler-demo',
  imports: [
    Scheduler,
    SchedulerEvent,
    SchedulerGrid,
    SchedulerGridBody,
    SchedulerGridHeader,
    SchedulerGridRow,
    SchedulerHeaderCell,
    SchedulerHeading,
    SchedulerMoveHandle,
    SchedulerNextButton,
    SchedulerNowIndicator,
    SchedulerPlaceholder,
    SchedulerPrevButton,
    SchedulerResizeHandle,
    SchedulerRowHeader,
    SchedulerSlot,
    SchedulerTodayButton,
  ],
  template: `
    <div
      uiScheduler
      view="workWeek"
      defaultDate="2026-11-10"
      minTime="08:00"
      maxTime="18:00"
      scrollToTime="09:00"
      [events]="events()"
      (eventChange)="move($event.value)"
      class="w-4xl max-w-full [--scheduler-gutter:5rem]"
    >
      <div class="flex items-center gap-2">
        <h2 uiSchedulerHeading class="me-auto"></h2>
        <button uiSchedulerPrevButton></button>
        <button uiSchedulerTodayButton>Today</button>
        <button uiSchedulerNextButton></button>
      </div>
      <div uiSchedulerGrid class="max-h-96">
        <ng-template uiSchedulerGridContent let-grid>
          <div uiSchedulerGridHeader class="min-w-4xl">
            <div uiSchedulerGridRow>
              <div uiSchedulerHeaderCell aria-label="Time"></div>
              @for (day of grid.days; track day.date) {
                <div uiSchedulerHeaderCell [date]="day.date"></div>
              }
            </div>
            <div uiSchedulerGridRow>
              <div uiSchedulerRowHeader></div>
              @for (cell of grid.allDay; track cell.date) {
                <div uiSchedulerSlot [date]="cell.date">
                  @for (segment of cell.events; track segment.id) {
                    <div uiSchedulerEvent [event]="eventOf(segment.id)" [segment]="segment">
                      {{ eventOf(segment.id).title }}
                    </div>
                  }
                  @if (grid.placeholder?.slot === cell.date) {
                    <div uiSchedulerPlaceholder></div>
                  }
                </div>
              }
            </div>
          </div>
          <div uiSchedulerGridBody class="min-w-4xl">
            @for (row of grid.rows; track row.time; let rowIndex = $index) {
              <div uiSchedulerGridRow>
                <div uiSchedulerRowHeader [time]="row.hourStart ? row.time : undefined"></div>
                @for (slot of row.slots; track slot.start; let dayIndex = $index) {
                  <div uiSchedulerSlot [start]="slot.start">
                    @for (segment of slot.events; track segment.id) {
                      <div uiSchedulerEvent [event]="eventOf(segment.id)" [segment]="segment">
                        {{ eventOf(segment.id).title }}
                      </div>
                      <button
                        uiSchedulerMoveHandle
                        [event]="eventOf(segment.id)"
                        [segment]="segment"
                      ></button>
                      <button
                        uiSchedulerResizeHandle
                        edge="start"
                        [event]="eventOf(segment.id)"
                        [segment]="segment"
                      ></button>
                      <button
                        uiSchedulerResizeHandle
                        edge="end"
                        [event]="eventOf(segment.id)"
                        [segment]="segment"
                      ></button>
                    }
                    @if (grid.placeholder?.slot === slot.start) {
                      <div uiSchedulerPlaceholder></div>
                    }
                    @if (rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date) {
                      <div uiSchedulerNowIndicator></div>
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
  readonly events = signal<SchedulerEventData[]>([
    { id: 'planning', title: 'Planning', start: '2026-11-09T10:00', end: '2026-11-09T11:30' },
    { id: 'review', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
    { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
    { id: 'lunch', title: 'Team lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
    { id: 'one-on-one', title: '1:1', start: '2026-11-12T14:00', end: '2026-11-12T14:30' },
    { id: 'offsite', title: 'Offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
  ])

  readonly eventOf = (id: string) => this.events().find((e) => e.id === id)!

  move(change: SchedulerEventChange) {
    this.events.update((list) =>
      list.map((e) => (e.id === change.id ? { ...e, start: change.start, end: change.end } : e)),
    )
  }
}
