import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Scheduler,
  SchedulerAgenda,
  SchedulerAgendaDay,
  SchedulerAgendaHeading,
  SchedulerEmpty,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoreButton,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '../../angular/scheduler/scheduler.ts'
import * as styles from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import {
  day,
  events,
  expectAgenda,
  expectGrabShowsPlaceholder,
  expectNextShowsTomorrow,
  expectScheduler,
  navigation,
  today,
} from '../scheduler-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Scheduler,
  SchedulerHeading,
  SchedulerPrevButton,
  SchedulerNextButton,
  SchedulerTodayButton,
  ...SchedulerGrid,
  SchedulerGridHeader,
  SchedulerGridBody,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerEvent,
  SchedulerMoveHandle,
  SchedulerResizeHandle,
  SchedulerPlaceholder,
  SchedulerNowIndicator,
  SchedulerMoreButton,
  ...SchedulerAgenda,
  SchedulerAgendaDay,
  SchedulerAgendaHeading,
  SchedulerEmpty,
]

async function press(action: () => void) {
  action()
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

const classNames = {
  root: cn(styles.schedulerClassName, 'mt-7'),
  heading: styles.schedulerHeadingClassName,
  prev: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  next: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  today: cn(buttonVariants(today), styles.schedulerNavigationButtonClassName),
  grid: styles.schedulerGridClassName,
  header: styles.schedulerGridHeaderClassName,
  body: styles.schedulerGridBodyClassName,
  row: styles.schedulerGridRowClassName,
  headerCell: styles.schedulerHeaderCellClassName,
  rowHeader: styles.schedulerRowHeaderClassName,
  slot: styles.schedulerSlotClassName,
  event: styles.schedulerEventClassName,
  move: styles.schedulerMoveHandleClassName,
  resize: styles.schedulerResizeHandleClassName,
  now: styles.schedulerNowIndicatorClassName,
  more: styles.schedulerMoreButtonClassName,
}

const iconClassNames = {
  navigation: styles.schedulerNavigationIconClassName,
  grip: styles.schedulerMoveHandleIconClassName,
}

const agendaClassNames = {
  agenda: styles.schedulerAgendaClassName,
  day: styles.schedulerAgendaDayClassName,
  heading: styles.schedulerAgendaHeadingClassName,
  empty: styles.schedulerEmptyClassName,
}

const roots = `[defaultDate]="day.today" [today]="day.today" [now]="day.now" [minTime]="day.minTime"
  [maxTime]="day.maxTime" [locale]="day.locale"`

/** The host compiled just in time with the fixture's data, as `parts.ts`'s `host`. */
function host(selector: string, template: string): Type<object> {
  return Component({ selector, imports: parts, template })(
    class {
      readonly day = day
      readonly events = events
      readonly eventOf = (id: string) => events.find((event) => event.id === id)!
    },
  ) as Type<object>
}

const DayView = host(
  'ui-scheduler-day',
  `<div uiScheduler [class]="'mt-7'" view="day" ${roots} [events]="events">
  <h2 uiSchedulerHeading></h2>
  <button uiSchedulerPrevButton></button>
  <button uiSchedulerTodayButton>Today</button>
  <button uiSchedulerNextButton></button>
  <div uiSchedulerGrid>
    <ng-template uiSchedulerGridContent let-grid>
      <div uiSchedulerGridHeader>
        <div uiSchedulerGridRow>
          <div uiSchedulerHeaderCell></div>
          @for (d of grid.days; track d.date) {
            <div uiSchedulerHeaderCell [date]="d.date"></div>
          }
        </div>
        <div uiSchedulerGridRow>
          <div uiSchedulerRowHeader></div>
          @for (cell of grid.allDay; track cell.date) {
            <div uiSchedulerSlot [date]="cell.date">
              <button uiSchedulerMoreButton [date]="cell.date" [count]="2">+2</button>
            </div>
          }
        </div>
      </div>
      <div uiSchedulerGridBody>
        @for (row of grid.rows; track row.time; let rowIndex = $index) {
          <div uiSchedulerGridRow>
            <div uiSchedulerRowHeader [time]="row.hourStart ? row.time : undefined"></div>
            @for (s of row.slots; track s.start) {
              <div uiSchedulerSlot [start]="s.start">
                @for (segment of s.events; track segment.id) {
                  <div uiSchedulerEvent [event]="eventOf(segment.id)" [segment]="segment">{{ eventOf(segment.id).title }}</div>
                  <button uiSchedulerMoveHandle [event]="eventOf(segment.id)" [segment]="segment"></button>
                  <button uiSchedulerResizeHandle edge="end" [event]="eventOf(segment.id)" [segment]="segment"></button>
                }
                @if (grid.placeholder?.slot === s.start) {
                  <div uiSchedulerPlaceholder></div>
                }
                @if (rowIndex === 0 && grid.now) {
                  <div uiSchedulerNowIndicator></div>
                }
              </div>
            }
          </div>
        }
      </div>
    </ng-template>
  </div>
</div>`,
)

const AgendaView = host(
  'ui-scheduler-agenda',
  `<div uiScheduler view="agenda" [agendaDays]="2" ${roots} [events]="[]">
  <h2 uiSchedulerHeading></h2>
  <div uiSchedulerAgenda>
    <ng-template uiSchedulerAgendaContent let-agenda>
      @for (d of agenda.days; track d.date) {
        <div uiSchedulerAgendaDay [date]="d.date"><h3 uiSchedulerAgendaHeading></h3></div>
      }
    </ng-template>
  </div>
  <div uiSchedulerEmpty>No events</div>
</div>`,
)

describe('Scheduler', () => {
  it("renders the Day view's parts with their classes, lucide's icons and names", async () => {
    await render(DayView)
    await flush()
    expectScheduler(classNames, iconClassNames)
  })

  it('shows the next day on a press of the NextButton', async () => {
    await render(DayView)
    await flush()
    await expectNextShowsTomorrow(press)
  })

  it('draws the move Placeholder when Enter picks the Event up', async () => {
    await render(DayView)
    await flush()
    await expectGrabShowsPlaceholder(styles.schedulerPlaceholderClassName, press)
  })

  it('renders the agenda of an empty range with its day groups and the Empty', async () => {
    await render(AgendaView)
    await flush()
    expectAgenda(agendaClassNames)
  })
})
