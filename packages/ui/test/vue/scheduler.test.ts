import { h, nextTick } from 'vue'
import type { SchedulerGridData, SchedulerAgendaData } from '@hamur/ui-vue/scheduler'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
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
} from '../../vue/scheduler'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

async function press(action: () => void) {
  action()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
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

const eventOf = (id: string) => events.find((event) => event.id === id)!

const dayView = () =>
  h(Scheduler, { class: 'mt-7', view: 'day', defaultDate: day.today, ...day, events }, () => [
    h(SchedulerHeading),
    h(SchedulerPrevButton),
    h(SchedulerTodayButton, null, () => 'Today'),
    h(SchedulerNextButton),
    h(SchedulerGrid, null, {
      default: (grid: SchedulerGridData) => [
        h(SchedulerGridHeader, null, () => [
          h(SchedulerGridRow, null, () => [
            h(SchedulerHeaderCell),
            ...grid.days.map((d) => h(SchedulerHeaderCell, { key: d.date, date: d.date })),
          ]),
          h(SchedulerGridRow, null, () => [
            h(SchedulerRowHeader),
            ...grid.allDay.map((cell) =>
              h(SchedulerSlot, { key: cell.date, date: cell.date }, () =>
                h(SchedulerMoreButton, { date: cell.date, count: 2 }, () => '+2'),
              ),
            ),
          ]),
        ]),
        h(SchedulerGridBody, null, () =>
          grid.rows.map((row, rowIndex) =>
            h(SchedulerGridRow, { key: row.time }, () => [
              h(SchedulerRowHeader, { time: row.hourStart ? row.time : undefined }),
              ...row.slots.map((s) =>
                h(SchedulerSlot, { key: s.start, start: s.start }, () => [
                  ...s.events.flatMap((segment) => {
                    const event = eventOf(segment.id)
                    return [
                      h(SchedulerEvent, { key: event.id, event, segment }, () => event.title),
                      h(SchedulerMoveHandle, { key: `${event.id}-move`, event, segment }),
                      h(SchedulerResizeHandle, {
                        key: `${event.id}-end`,
                        event,
                        segment,
                        edge: 'end',
                      }),
                    ]
                  }),
                  grid.placeholder?.slot === s.start ? h(SchedulerPlaceholder) : null,
                  rowIndex === 0 && grid.now ? h(SchedulerNowIndicator) : null,
                ]),
              ),
            ]),
          ),
        ),
      ],
    }),
  ])

const agendaView = () =>
  h(
    Scheduler,
    { view: 'agenda', agendaDays: 2, defaultDate: day.today, ...day, events: [] },
    () => [
      h(SchedulerHeading),
      h(SchedulerAgenda, null, {
        default: (agenda: SchedulerAgendaData) =>
          agenda.days.map((d) =>
            h(SchedulerAgendaDay, { key: d.date, date: d.date }, () => h(SchedulerAgendaHeading)),
          ),
      }),
      h(SchedulerEmpty, null, () => 'No events'),
    ],
  )

describe('Scheduler', () => {
  it("renders the Day view's parts with their classes, lucide's icons and names", async () => {
    await render(dayView)
    expectScheduler(classNames, iconClassNames)
  })

  it('shows the next day on a press of the NextButton', async () => {
    await render(dayView)
    await expectNextShowsTomorrow(press)
  })

  it('draws the move Placeholder when Enter picks the Event up', async () => {
    await render(dayView)
    await expectGrabShowsPlaceholder(styles.schedulerPlaceholderClassName, press)
  })

  it('renders the agenda of an empty range with its day groups and the Empty', async () => {
    await render(agendaView)
    expectAgenda(agendaClassNames)
  })
})
